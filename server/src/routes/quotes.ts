import { z } from 'zod'
import { resource, text } from './resource.ts'
import type { Quote } from '../../../shared/types.ts'
const fields = z
  .object({
    customerId: text,
    validUntil: z
      .string()
      .datetime()
      .default(() => new Date().toISOString()),
  })
  .strict()
export default resource<Quote>((db) => db.quotes, {
  permissions: ['quotes.view', 'quotes.create', 'quotes.edit'],
  create: fields.transform((data) => ({
    ...data,
    sellerId: '',
    status: 'draft' as const,
    items: [],
    total: 0,
    convertedToOrderId: null,
  })),
  edit: fields.partial(),
  prepare: (data, user) => ({ ...data, sellerId: user.id }),
  visible: (row, user) => row.sellerId === user.id || user.permissions.includes('otherEmployeesSales.view'),
  validate: (db, _, data) => !data.customerId || !!db.customers.get(data.customerId),
})
