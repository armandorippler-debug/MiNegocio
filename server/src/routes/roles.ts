import { z } from 'zod'
import { resource, text } from './resource.ts'
import { isPermission, platformOnly } from '../../../shared/permissions.ts'
import type { Role } from '../../../shared/types.ts'
const fields = z
  .object({
    name: text,
    description: z.string().default(''),
    permissions: z.array(z.string().refine(isPermission)).default([]),
  })
  .strict()
export default resource<Role>((db) => db.roles, {
  permissions: ['roles.view', 'roles.create', 'roles.edit', 'roles.delete'],
  create: fields.transform((data) => ({ ...data, isSystem: false })),
  edit: fields.partial(),
  validate: (_, user, data, current) =>
    user.role === 'company_admin' &&
    !current?.isSystem &&
    (!data.permissions || user.permissions.includes('permissions.configure')) &&
    [...(current?.permissions ?? []), ...(data.permissions ?? [])].every(
      (p) => user.permissions.includes(p) && !platformOnly.includes(p),
    ),
  removable: (db, user, row) =>
    user.role === 'company_admin' &&
    !row.isSystem &&
    !db.employees.list().some((e) => e.roleIds.includes(row.id)),
})
