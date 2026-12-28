import { z } from 'zod'
import { resource, text } from './resource.ts'
import type { Order } from '../../../shared/types.ts'
const fields = z
  .object({
    customerId: text,
    channel: z.enum(['virtual_store', 'counter', 'external', 'admin']).default('admin'),
    currency: z.enum(['PYG', 'BRL', 'USD']).default('PYG'),
  })
  .strict()
export default resource<Order>((db) => db.orders, {
  permissions: ['orders.view', 'orders.create', 'orders.edit'],
  create: fields.transform((data) => ({
    ...data,
    sellerId: null,
    status: 'pending' as const,
    items: [],
    subtotal: 0,
    discount: 0,
    total: 0,
  })),
  edit: fields.pick({ customerId: true, channel: true }).partial(),
  prepare: (data, user) => ({ ...data, sellerId: user.id }),
  visible: (row, user) => row.sellerId === user.id || user.permissions.includes('otherEmployeesSales.view'),
  validate: (db, _, data) => !data.customerId || !!db.customers.get(data.customerId),
})
