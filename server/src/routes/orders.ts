import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import { resource, text } from './resource.ts'
import type { Order } from '../../../shared/types.ts'

const fields = z
  .object({
    customerId: text,
    channel: z.enum(['virtual_store', 'counter', 'external', 'admin']).default('admin'),
    currency: z.enum(['PYG', 'BRL', 'USD']).default('PYG'),
  })
  .strict()

const baseRouter = resource<Order>((db) => db.orders, {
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

const router = Router()

router.patch('/:id/status', allow('orders.edit'), (req, res) => {
  const input = z
    .object({ status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled']) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  if (input.data.status === 'cancelled' && !req.user.permissions.includes('orders.cancel')) {
    return res.sendStatus(403)
  }
  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (
    !current ||
    (current.sellerId !== req.user.id && !req.user.permissions.includes('otherEmployeesSales.view'))
  ) {
    return res.sendStatus(404)
  }
  if (
    input.data.status === 'cancelled' &&
    current.invoiced &&
    current.invoiceStatus !== 'cancelled' &&
    current.invoiceStatus !== 'credited'
  ) {
    return res.status(400).json({ error: 'invoice_must_be_cancelled_first' })
  }
  const patch: Partial<Order> = { status: input.data.status }
  if (input.data.status === 'paid' && (current.paidAmount ?? 0) < current.total) {
    const remaining = Math.max(0, current.total - (current.paidAmount ?? 0))
    if (remaining > 0) {
      patch.payments = [
        ...(current.payments ?? []),
        {
          id: randomUUID(),
          amount: remaining,
          method: 'cash',
          note: null,
          recordedBy: req.user.id,
          recordedAt: new Date().toISOString(),
        },
      ]
    }
    patch.paidAmount = current.total
    patch.paymentStatus = 'paid'
  }
  const updated = db.orders.update(current.id, patch)
  if (!updated) return res.sendStatus(404)
  recordAudit(req.user.companyId!, req.user.id, 'order.status_updated', 'Order', updated.id, {
    status: input.data.status,
  })
  res.json(updated)
})

router.post('/:id/invoice', allow('orders.edit'), (req, res) => {
  const input = z
    .object({
      invoiceNumber: z.string().trim().min(1).max(60).optional(),
      paymentCondition: z.enum(['cash', 'credit']).default('cash'),
      dueDate: z.string().datetime().nullable().optional(),
    })
    .strict()
    .safeParse(req.body ?? {})
  if (!input.success) return res.sendStatus(400)
  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (
    !current ||
    (current.sellerId !== req.user.id && !req.user.permissions.includes('otherEmployeesSales.view'))
  ) {
    return res.sendStatus(404)
  }
  if (current.status === 'cancelled') return res.sendStatus(400)
  const isReissue =
    Boolean(current.invoiced) &&
    (current.invoiceStatus === 'cancelled' || current.invoiceStatus === 'credited')
  if (current.invoiced && !isReissue) {
    return res.status(400).json({ error: 'already_invoiced' })
  }

  // Never reuse a previously issued or cancelled invoice number (SIFEN correlativity rule)
  const allIssuedCount = db.orders
    .list()
    .reduce((sum, o) => sum + (o.invoiced ? 1 : 0) + (o.invoiceHistory?.length ?? 0), 0)
  const invoiceNumber =
    input.data.invoiceNumber || `FAC-${String(allIssuedCount + 1).padStart(4, '0')}`

  const invoiceHistory = isReissue && current.invoiceNumber
    ? [
        ...(current.invoiceHistory ?? []),
        {
          invoiceNumber: current.invoiceNumber,
          invoicedAt: current.invoicedAt ?? current.createdAt,
          invoiceStatus: current.invoiceStatus as 'cancelled' | 'credited',
          cancelledAt: current.invoiceCancelledAt ?? new Date().toISOString(),
          reason: current.invoiceCancellationReason ?? '',
          creditNoteNumber: current.creditNoteNumber ?? null,
          paymentCondition: current.paymentCondition,
        },
      ]
    : current.invoiceHistory

  const paidAmount =
    typeof current.paidAmount === 'number'
      ? current.paidAmount
      : current.status === 'paid'
        ? current.total
        : 0
  const paymentStatus =
    current.paymentStatus ??
    (paidAmount >= current.total && current.total > 0
      ? 'paid'
      : paidAmount > 0
        ? 'partial'
        : 'unpaid')
  const updated = db.orders.update(current.id, {
    invoiced: true,
    invoiceNumber,
    invoicedAt: new Date().toISOString(),
    invoiceStatus: 'active',
    invoiceCancelledAt: null,
    invoiceCancellationReason: null,
    creditNoteNumber: null,
    invoiceHistory,
    paymentCondition: input.data.paymentCondition,
    dueDate: input.data.dueDate !== undefined ? input.data.dueDate : current.dueDate ?? null,
    paidAmount,
    paymentStatus,
  })
  if (!updated) return res.sendStatus(404)
  recordAudit(
    req.user.companyId!,
    req.user.id,
    isReissue ? 'order.invoice_reissued' : 'order.invoiced',
    'Order',
    updated.id,
    {
      invoiceNumber,
      paymentCondition: input.data.paymentCondition,
      ...(isReissue ? { replacedInvoiceNumber: current.invoiceNumber } : {}),
    },
  )
  res.json(updated)
})

const INVOICE_CANCEL_WINDOW_MS = 48 * 60 * 60 * 1000

router.post('/:id/invoice/cancel', allow('orders.cancel'), (req, res) => {
  const input = z
    .object({
      reason: z.string().trim().min(5).max(240),
      mode: z.enum(['auto', 'cancel_event', 'credit_note']).default('auto'),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (
    !current ||
    (current.sellerId !== req.user.id && !req.user.permissions.includes('otherEmployeesSales.view'))
  ) {
    return res.sendStatus(404)
  }
  if (!current.invoiced || current.invoiceStatus === 'cancelled' || current.invoiceStatus === 'credited') {
    return res.status(400).json({ error: 'invoice_not_cancellable' })
  }

  const issuedMs = current.invoicedAt ? new Date(current.invoicedAt).getTime() : new Date(current.createdAt).getTime()
  const withinWindow = Date.now() - issuedMs <= INVOICE_CANCEL_WINDOW_MS

  if (input.data.mode === 'cancel_event' && !withinWindow) {
    return res.status(400).json({ error: 'cancel_window_expired_use_credit_note' })
  }

  const useCreditNote = input.data.mode === 'credit_note' || !withinWindow
  const nowIso = new Date().toISOString()

  if (useCreditNote) {
    const ncCount =
      db.orders.list().reduce(
        (sum, o) =>
          sum +
          (o.invoiceStatus === 'credited' ? 1 : 0) +
          (o.invoiceHistory?.filter((h) => h.invoiceStatus === 'credited').length ?? 0),
        0,
      ) + 1
    const creditNoteNumber = `NC-${String(ncCount).padStart(4, '0')}`
    const updated = db.orders.update(current.id, {
      invoiceStatus: 'credited',
      creditNoteNumber,
      invoiceCancelledAt: nowIso,
      invoiceCancellationReason: input.data.reason,
    })
    if (!updated) return res.sendStatus(404)
    recordAudit(req.user.companyId!, req.user.id, 'order.invoice_credit_note', 'Order', updated.id, {
      invoiceNumber: current.invoiceNumber,
      creditNoteNumber,
      reason: input.data.reason,
    })
    return res.json(updated)
  }

  const updated = db.orders.update(current.id, {
    invoiceStatus: 'cancelled',
    invoiceCancelledAt: nowIso,
    invoiceCancellationReason: input.data.reason,
  })
  if (!updated) return res.sendStatus(404)
  recordAudit(req.user.companyId!, req.user.id, 'order.invoice_cancelled', 'Order', updated.id, {
    invoiceNumber: current.invoiceNumber,
    reason: input.data.reason,
  })
  res.json(updated)
})

router.use(baseRouter)

export default router
