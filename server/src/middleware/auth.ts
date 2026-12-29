import { randomBytes } from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { companies, platformUsers, tenant, seed } from '../repositories/mockRepository.ts'
import { isPermission, platformOnly } from '../../../shared/permissions.ts'
import type { User } from '../../../shared/types.ts'

declare global {
  namespace Express {
    interface Request {
      user: User
    }
  }
}
const demo = ['development', 'test'].includes(process.env.NODE_ENV ?? '')
const accounts = demo ? await import('../../../shared/mockData.ts') : null
if (accounts) seed(accounts)
type Identity = { id: string; companyId: string | null }
const sessions = new Map<string, Identity & { expires: number }>()
const invitedAccounts = new Map<string, { id: string; companyId: string; email: string; password: string }>()
const invites = new Map<string, { token: string; userId: string; companyId: string; expires: number }>()

export function createInviteToken(userId: string, companyId: string): string {
  for (const [k, v] of invites) {
    if (v.expires <= Date.now() || (v.userId === userId && v.companyId === companyId)) {
      invites.delete(k)
    }
  }
  const token = randomBytes(24).toString('hex')
  invites.set(token, { token, userId, companyId, expires: Date.now() + 7 * 24 * 3600 * 1000 })
  return token
}

export function registerBuyerAccount(
  companyId: string,
  data: {
    name: string
    email: string
    phone: string
    password: string
    address?: string
    city?: string
  },
): { token: string; user: User } | 'conflict' | 'not_found' {
  const company = companies.get(companyId)
  if (!company || company.status !== 'active') return 'not_found'
  const db = tenant(companyId)
  const emailLower = data.email.trim().toLowerCase()
  const existsInUsers = db.users.list().some((u) => u.email.toLowerCase() === emailLower)
  const existsInDemo = accounts?.DEMO_ACCOUNTS.some((a) => a.email.toLowerCase() === emailLower)
  if (existsInUsers || existsInDemo || invitedAccounts.has(emailLower)) return 'conflict'

  const created = db.users.create({
    name: data.name.trim(),
    email: emailLower,
    phone: data.phone.trim(),
    language: company.language,
    role: 'buyer',
    status: 'active',
    permissions: [],
  })

  if (!db.customers.list().some((c) => c.email.toLowerCase() === emailLower)) {
    db.customers.create({
      name: data.name.trim(),
      email: emailLower,
      phone: data.phone.trim(),
      document: null,
      address:
        data.address?.trim() || data.city?.trim()
          ? { street: data.address?.trim() ?? '', city: data.city?.trim() ?? '' }
          : null,
    })
  }

  invitedAccounts.set(emailLower, {
    id: created.id,
    companyId,
    email: emailLower,
    password: data.password,
  })

  const user = resolve({ id: created.id, companyId })
  if (!user) return 'not_found'
  const token = randomBytes(32).toString('hex')
  sessions.set(token, { id: user.id, companyId, expires: Date.now() + 3600000 })
  return { token, user }
}

export function loginBuyerAccount(
  companyId: string,
  email: string,
  password: string,
): { token: string; user: User } | null {
  const emailLower = email.trim().toLowerCase()
  const invited = [...invitedAccounts.values()].find(
    (a) => a.email.toLowerCase() === emailLower && a.password === password,
  )
  const account =
    invited ??
    accounts?.DEMO_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === emailLower && a.password === password,
    )
  const user = account && resolve(account)
  if (!user || user.companyId !== companyId || user.role !== 'buyer') return null
  const token = randomBytes(32).toString('hex')
  for (const [key, s] of sessions) if (s.expires <= Date.now()) sessions.delete(key)
  sessions.set(token, { id: user.id, companyId, expires: Date.now() + 3600000 })
  return { token, user }
}
function resolve({ id, companyId }: Identity) {
  if (!companyId) {
    const user = platformUsers.get(id)
    if (user?.role === 'super_admin' && user.status === 'active' && !user.companyId) {
      user.permissions = user.permissions.filter(
        (p) =>
          isPermission(p) && ['companies', 'subscription', 'finance', 'reports'].includes(p.split('.')[0]),
      )
      return user
    }
    return
  }
  if (companies.get(companyId)?.status !== 'active') return
  const db = tenant(companyId)
  const u = db.users.get(id)
  if (!u || u.status !== 'active' || u.role === 'super_admin') return
  if (u.role === 'buyer') u.permissions = []
  else if (u.role === 'employee') {
    const emp = db.employees.list().find((e) => e.userId === id)
    if (emp?.status !== 'active') return
    const basePerms = emp.roleIds.flatMap((r) => db.roles.get(r)?.permissions ?? [])
    u.permissions =
      u.customPermissions !== undefined
        ? [...new Set(u.customPermissions)]
        : [...new Set(basePerms)]
  } else if (u.role !== 'company_admin') return
  if (
    u.role === 'company_admin' &&
    u.permissions.includes('finance.view') &&
    !u.permissions.includes('finance.edit')
  ) {
    u.permissions = [...u.permissions, 'finance.edit']
  }
  if (
    u.role === 'company_admin' &&
    u.permissions.includes('quotes.edit') &&
    !u.permissions.includes('quotes.delete')
  ) {
    u.permissions = [...u.permissions, 'quotes.delete']
  }
  u.permissions = u.permissions.filter((p) => isPermission(p) && !platformOnly.includes(p))
  return u
}
const credentials = z.object({ email: z.string().email(), password: z.string().min(1) }).strict()
export function revokeUser(id: string) {
  for (const [key, s] of sessions) if (s.id === id) sessions.delete(key)
}
export function revokeCompany(id: string) {
  for (const [key, s] of sessions) if (s.companyId === id) sessions.delete(key)
}
export const auth = Router()
auth.post('/login', (req, res) => {
  if (!accounts || req.get('x-company-id') !== undefined) return res.sendStatus(403)
  const input = credentials.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const invited = [...invitedAccounts.values()].find(
    (a) => a.email === input.data.email && a.password === input.data.password,
  )
  const account =
    invited ??
    accounts.DEMO_ACCOUNTS.find(
      (a) => a.email === input.data.email && a.password === input.data.password,
    )
  const user = account && resolve(account)
  if (!user || user.email !== input.data.email) return res.sendStatus(401)
  const token = randomBytes(32).toString('hex')
  for (const [key, s] of sessions) if (s.expires <= Date.now()) sessions.delete(key)
  sessions.set(token, { id: user.id, companyId: user.companyId, expires: Date.now() + 3600000 })
  res.json({ token, user })
})
auth.get('/invite/:token', (req, res) => {
  const entry = invites.get(String(req.params.token))
  if (!entry || entry.expires <= Date.now()) {
    invites.delete(String(req.params.token))
    return res.sendStatus(404)
  }
  const company = companies.get(entry.companyId)
  const db = tenant(entry.companyId)
  const target = db.users.get(entry.userId)
  if (!company || company.status !== 'active' || !target) return res.sendStatus(404)
  res.json({
    companyId: company.id,
    companyName: company.name,
    companyLogo: company.settings.panelLogo ?? company.settings.logo ?? null,
    name: target.name,
    email: target.email,
    phone: target.phone,
    language: target.language,
  })
})
auth.post('/invite/:token/accept', (req, res) => {
  const entry = invites.get(String(req.params.token))
  if (!entry || entry.expires <= Date.now()) {
    invites.delete(String(req.params.token))
    return res.sendStatus(404)
  }
  const schema = z
    .object({
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(40).default(''),
      password: z.string().min(6).max(128),
    })
    .strict()
  const input = schema.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const company = companies.get(entry.companyId)
  const db = tenant(entry.companyId)
  const target = db.users.get(entry.userId)
  if (!company || company.status !== 'active' || !target) return res.sendStatus(404)
  db.users.update(target.id, {
    name: input.data.name,
    phone: input.data.phone,
    status: 'active',
    invitePending: false,
  })
  const emp = db.employees.list().find((e) => e.userId === target.id)
  if (emp) db.employees.update(emp.id, { status: 'active' })
  invitedAccounts.set(target.email, {
    id: target.id,
    companyId: entry.companyId,
    email: target.email,
    password: input.data.password,
  })
  invites.delete(String(req.params.token))
  const user = resolve({ id: target.id, companyId: entry.companyId })
  if (!user) return res.sendStatus(500)
  const token = randomBytes(32).toString('hex')
  sessions.set(token, { id: user.id, companyId: user.companyId, expires: Date.now() + 3600000 })
  res.json({ token, user })
})
export const authenticate: RequestHandler = (req, res, next) => {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization') ?? '')?.[1] ?? ''
  const session = sessions.get(token)
  const user = session && session.expires > Date.now() && resolve(session)
  if (!user) {
    sessions.delete(token)
    return res.sendStatus(401)
  }
  if (req.get('x-company-id') !== undefined) return res.sendStatus(403)
  req.user = user
  res.locals.token = token
  next()
}
auth.get('/session', authenticate, (req, res) => res.json(req.user))
auth.post('/logout', authenticate, (_req, res) => {
  sessions.delete(res.locals.token)
  res.json({ ok: true })
})
