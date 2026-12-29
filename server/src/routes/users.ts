import { Router } from 'express'
import { z } from 'zod'
import { createInviteToken, revokeUser } from '../middleware/auth.ts'
import { allow } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { isPermission, platformOnly } from '../../../shared/permissions.ts'
import { recordAudit } from './audit.ts'
import { resource, text, language, status } from './resource.ts'
import type { Permission, User } from '../../../shared/types.ts'

const fields = z
  .object({ name: text, phone: z.string().default(''), language: language.default('es') })
  .strict()

const baseRouter = resource<User>((db) => db.users, {
  permissions: ['users.view', 'users.create', 'users.edit', 'users.deactivate'],
  create: fields
    .extend({ email: z.string().email() })
    .transform((data) => ({
      ...data,
      role: 'employee' as const,
      status: 'active' as const,
      permissions: [],
    })),
  edit: fields.partial(),
  validate: (db, user, data, current) => {
    if (user.role !== 'company_admin') return false
    if (current) return current.role === 'employee'
    const company = companies.get(user.companyId!)
    if (!company || db.users.list().length >= company.limits.users) return false
    return !db.users.list().some((u) => u.email === data.email)
  },
  removable: (db, user, row) => {
    if (user.role !== 'company_admin' || row.role !== 'employee') return false
    revokeUser(row.id)
    const emp = db.employees.list().find((e) => e.userId === row.id)
    if (emp) db.employees.delete(emp.id)
    return true
  },
})

const router = Router()

function enrichUser(companyId: string, row: User): User {
  if (row.role !== 'employee') return row
  const db = tenant(companyId)
  const emp = db.employees.list().find((e) => e.userId === row.id)
  const roleIds = emp?.roleIds ?? []
  const rolePerms = roleIds.flatMap((r) => db.roles.get(r)?.permissions ?? [])
  const permissions =
    row.customPermissions !== undefined
      ? [...new Set(row.customPermissions)]
      : [...new Set(rolePerms)]
  return { ...row, roleIds, permissions }
}

router.get('/', allow('users.view'), (req, res) => {
  const companyId = req.user.companyId
  if (!companyId) return res.json([])
  const db = tenant(companyId)
  res.json(db.users.list().map((u) => enrichUser(companyId, u)))
})

const inviteSchema = z
  .object({
    name: text,
    email: z.string().email(),
    phone: z.string().default(''),
    language: language.default('es'),
    roleIds: z.array(text).default([]),
    customPermissions: z.array(z.string().refine(isPermission)).optional(),
  })
  .strict()

router.post('/invite', allow('users.create'), (req, res) => {
  if (req.user.role !== 'company_admin' || !req.user.companyId) return res.sendStatus(403)
  const input = inviteSchema.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const companyId = req.user.companyId
  const company = companies.get(companyId)
  const db = tenant(companyId)
  if (!company || db.users.list().length >= company.limits.users) return res.sendStatus(400)
  if (db.users.list().some((u) => u.email.toLowerCase() === input.data.email.toLowerCase())) {
    return res.sendStatus(409)
  }
  const roleIds = input.data.roleIds
  if (
    roleIds.some((id) => {
      const r = db.roles.get(id)
      return !r || !r.permissions.every((p) => req.user.permissions.includes(p))
    })
  ) {
    return res.sendStatus(403)
  }
  if (input.data.customPermissions) {
    if (!req.user.permissions.includes('permissions.configure')) return res.sendStatus(403)
    const allowed = input.data.customPermissions.every(
      (p) => req.user.permissions.includes(p) && !platformOnly.includes(p),
    )
    if (!allowed) return res.sendStatus(403)
  }
  const created = db.users.create({
    name: input.data.name,
    email: input.data.email,
    phone: input.data.phone,
    language: input.data.language,
    role: 'employee',
    status: 'inactive',
    invitePending: true,
    permissions: [],
    ...(input.data.customPermissions
      ? { customPermissions: input.data.customPermissions as Permission[] }
      : {}),
  })
  db.employees.create({
    userId: created.id,
    language: input.data.language,
    roleIds,
    status: 'inactive',
  })
  const inviteToken = createInviteToken(created.id, companyId)
  recordAudit(companyId, req.user.id, 'user.invited', 'User', created.id, {
    email: created.email,
    roleIds,
  })
  res.status(201).json({
    user: enrichUser(companyId, created),
    inviteToken,
    invitePath: `/convite/${inviteToken}`,
  })
})

router.post('/:id/invite-link', allow('users.edit'), (req, res) => {
  if (req.user.role !== 'company_admin' || !req.user.companyId) return res.sendStatus(403)
  const companyId = req.user.companyId
  const db = tenant(companyId)
  const target = db.users.get(String(req.params.id))
  if (!target || target.role !== 'employee') return res.sendStatus(404)
  const inviteToken = createInviteToken(target.id, companyId)
  res.json({ inviteToken, invitePath: `/convite/${inviteToken}` })
})

router.put('/:id/access', allow('permissions.configure'), (req, res) => {
  if (req.user.role !== 'company_admin' || !req.user.companyId) return res.sendStatus(403)
  const input = z
    .object({
      roleIds: z.array(text),
      customPermissions: z.array(z.string().refine(isPermission)).optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const companyId = req.user.companyId
  const db = tenant(companyId)
  const target = db.users.get(String(req.params.id))
  if (!target || target.role !== 'employee') return res.sendStatus(404)
  const roleOk = input.data.roleIds.every((id) => {
    const r = db.roles.get(id)
    return r && r.permissions.every((p) => req.user.permissions.includes(p))
  })
  if (!roleOk) return res.sendStatus(403)
  if (input.data.customPermissions) {
    const permsOk = input.data.customPermissions.every(
      (p) => req.user.permissions.includes(p) && !platformOnly.includes(p),
    )
    if (!permsOk) return res.sendStatus(403)
  }
  const emp = db.employees.list().find((e) => e.userId === target.id)
  if (emp) {
    db.employees.update(emp.id, { roleIds: input.data.roleIds })
  } else {
    db.employees.create({
      userId: target.id,
      language: target.language,
      roleIds: input.data.roleIds,
      status: target.status,
    })
  }
  const updated = db.users.update(target.id, {
    customPermissions: input.data.customPermissions as Permission[] | undefined,
  })!
  revokeUser(target.id)
  recordAudit(companyId, req.user.id, 'user.access_updated', 'User', target.id, {
    roleIds: input.data.roleIds,
  })
  res.json(enrichUser(companyId, updated))
})

router.patch('/:id/status', allow('users.deactivate'), (req, res) => {
  if (req.user.role !== 'company_admin' || !req.user.companyId) return res.sendStatus(403)
  const input = z.object({ status }).strict().safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const companyId = req.user.companyId
  const db = tenant(companyId)
  const target = db.users.get(String(req.params.id))
  if (!target || target.role !== 'employee' || target.id === req.user.id) return res.sendStatus(404)
  const updated = db.users.update(target.id, { status: input.data.status })!
  const emp = db.employees.list().find((e) => e.userId === target.id)
  if (emp) db.employees.update(emp.id, { status: input.data.status })
  if (input.data.status === 'inactive') revokeUser(target.id)
  recordAudit(companyId, req.user.id, 'user.status_updated', 'User', target.id, {
    status: input.data.status,
  })
  res.json(enrichUser(companyId, updated))
})

router.post('/:id/transfer', allow('users.edit'), (req, res) => {
  if (req.user.role !== 'company_admin' || !req.user.companyId) return res.sendStatus(403)
  const input = z.object({ targetUserId: text }).strict().safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const companyId = req.user.companyId
  const db = tenant(companyId)
  const fromUser = db.users.get(String(req.params.id))
  const toUser = db.users.get(input.data.targetUserId)
  if (!fromUser || !toUser || toUser.status !== 'active' || fromUser.id === toUser.id) {
    return res.sendStatus(400)
  }
  recordAudit(companyId, req.user.id, 'user.responsibilities_transferred', 'User', fromUser.id, {
    fromUserId: fromUser.id,
    toUserId: toUser.id,
  })
  res.json({ ok: true, fromUserId: fromUser.id, toUserId: toUser.id })
})

router.use(baseRouter)

export default router
