import { z } from 'zod'
import { resource, text, language } from './resource.ts'
import type { User } from '../../../shared/types.ts'
const fields = z
  .object({ name: text, phone: z.string().default(''), language: language.default('es') })
  .strict()
export default resource<User>((db) => db.users, {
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
  validate: (db, user, data, current) =>
    user.role === 'company_admin' &&
    (current ? current.role === 'employee' : !db.users.list().some((u) => u.email === data.email)),
  removable: (db, user, row) =>
    user.role === 'company_admin' &&
    row.role === 'employee' &&
    !db.employees.list().some((e) => e.userId === row.id),
})
