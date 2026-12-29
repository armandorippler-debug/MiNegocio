import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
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

function customerHasBlockingOrders(db: ReturnType<typeof tenant>, customerId: string) {
  return db.orders.list().some((o) => {
    if (o.customerId !== customerId) return false
    const hasActiveInvoice = Boolean(
      o.invoiced && o.invoiceStatus !== 'cancelled' && o.invoiceStatus !== 'credited',
    )
    if (hasActiveInvoice) return true
    if (o.status !== 'cancelled') return true
    return false
  })
}

const baseRouter = resource<Customer>((db) => db.customers, {
  permissions: ['customers.view', 'customers.create', 'customers.edit', 'customers.delete'],
  create: fields,
  edit: fields.partial(),
  removable: (db, _user, row) => !customerHasBlockingOrders(db, row.id),
})

const router = Router()

router.post('/bulk-delete', allow('customers.delete'), (req, res) => {
  const input = z
    .object({ ids: z.array(z.string().min(1)).min(1).max(200) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const deletedIds: string[] = []
  const blockedIds: string[] = []

  for (const id of [...new Set(input.data.ids)]) {
    const row = db.customers.get(id)
    if (!row) continue
    if (customerHasBlockingOrders(db, id)) {
      blockedIds.push(id)
      continue
    }
    // Cascade-clean unconverted/cancelled customer quotes & cancelled orders without active invoices
    for (const q of db.quotes.list()) {
      if (q.customerId === id && !q.convertedToOrderId && q.status !== 'converted') {
        db.quotes.delete(q.id)
      }
    }
    for (const o of db.orders.list()) {
      if (o.customerId === id && o.status === 'cancelled' && o.invoiceStatus !== 'active') {
        db.orders.delete(o.id)
      }
    }
    if (db.customers.delete(id)) deletedIds.push(id)
  }

  if (deletedIds.length) {
    recordAudit(
      req.user.companyId!,
      req.user.id,
      'customer.bulk_deleted',
      'Customer',
      deletedIds[0],
      { deletedIds, blockedIds },
    )
  }
  res.json({ deletedIds, blockedIds })
})

router.use(baseRouter)
export default router
