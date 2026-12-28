import { z } from 'zod'
import { resource, text } from './resource.ts'
import type { Customer } from '../../../shared/types.ts'
const fields = z
  .object({
    name: text,
    email: z.union([z.string().email(), z.literal('')]).default(''),
    phone: z.string().default(''),
    document: text.nullable().default(null),
    address: z.record(z.string()).nullable().default(null),
  })
  .strict()
export default resource<Customer>((db) => db.customers, {
  permissions: ['customers.view', 'customers.create', 'customers.edit', 'customers.delete'],
  create: fields,
  edit: fields.partial(),
})
