import { revokeUser } from '../middleware/auth.ts'
import { z } from 'zod'
import { resource, text, language, status } from './resource.ts'
import { allow } from '../middleware/rbac.ts'
import { tenant } from '../repositories/mockRepository.ts'
import type { Employee } from '../../../shared/types.ts'
const fields = z.object({ language: language.default('es'), roleIds: z.array(text).default([]) }).strict()
const router = resource<Employee>((db) => db.employees, {
  permissions: ['users.view', 'users.create', 'users.edit', 'users.deactivate'],
  create: fields.extend({ userId: text }).transform((data) => ({ ...data, status: 'active' as const })),
  edit: fields.partial(),
  validate: (db, user, data) =>
    user.role === 'company_admin' &&
    (!data.userId ||
      (db.users.get(data.userId)?.role === 'employee' &&
        !db.employees.list().some((e) => e.userId === data.userId))) &&
    (!data.roleIds ||
      (user.permissions.includes('permissions.configure') &&
        data.roleIds.every((id) =>
          db.roles.get(id)?.permissions.every((p) => user.permissions.includes(p)),
        ))),
  removable: (_, user, row) => {
    if (user.role !== 'company_admin') return false
    revokeUser(row.userId)
    return true
  },
})
router.patch('/:id/status', allow('users.deactivate'), (req, res) => {
  if (req.user.role !== 'company_admin') return res.sendStatus(403)
  const input = z.object({ status }).strict().safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const row = tenant(req.user.companyId!).employees.update(String(req.params.id), input.data)
  if (!row) return res.sendStatus(404)
  if (row.status === 'inactive') revokeUser(row.userId)
  res.json(row)
})
export default router
