import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { allow, hasModule } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import type {
  Order,
  OrderInstallment,
  OrderPayment,
  OrderPaymentStatus,
} from '../../../shared/types.ts'

export function resolveOrderFinance(order: Order): {
  paidAmount: number
  remainingAmount: number
  paymentStatus: OrderPaymentStatus
  isOverdue: boolean
} {
  const paidAmount =
    typeof order.paidAmount === 'number'
      ? order.paidAmount
      : order.status === 'paid'
        ? order.total
        : 0
  const remainingAmount = Math.max(0, order.total - paidAmount)
  const paymentStatus: OrderPaymentStatus =
    order.paymentStatus ??
    (paidAmount >= order.total && order.total > 0
      ? 'paid'
      : paidAmount > 0
        ? 'partial'
        : 'unpaid')
  const isOverdue = Boolean(
    order.dueDate &&
      paymentStatus !== 'paid' &&
      order.status !== 'cancelled' &&
      new Date(order.dueDate).getTime() < Date.now(),
  )
  return { paidAmount, remainingAmount, paymentStatus, isOverdue }
}

const router = Router()

router.use((req, res, next) => {
  if (!hasModule(req.user.companyId, 'finance')) return res.sendStatus(403)
  next()
})

router.get('/orders', allow('finance.view'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company) return res.sendStatus(404)
  const db = tenant(company.id)
  const customersById = new Map(db.customers.list().map((c) => [c.id, c]))
  const allOrders = db.orders
    .list()
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  let totalSales = 0
  let totalReceived = 0
  let totalPending = 0
  let totalOverdue = 0
  const counts = { unpaid: 0, partial: 0, paid: 0, overdue: 0 }

  const orders = allOrders.map((order) => {
    const fin = resolveOrderFinance(order)
    const customer = customersById.get(order.customerId)
    if (order.status !== 'cancelled') {
      totalSales += order.total
      totalReceived += fin.paidAmount
      totalPending += fin.remainingAmount
      if (fin.isOverdue) {
        totalOverdue += fin.remainingAmount
        counts.overdue += 1
      }
      counts[fin.paymentStatus] += 1
    }
    return {
      ...order,
      paidAmount: fin.paidAmount,
      remainingAmount: fin.remainingAmount,
      paymentStatus: fin.paymentStatus,
      isOverdue: fin.isOverdue,
      customerName: customer?.name ?? null,
      customerPhone: customer?.phone ?? null,
      customerEmail: customer?.email ?? null,
    }
  })

  res.json({
    summary: {
      currency: company.currency,
      totalSales,
      totalReceived,
      totalPending,
      totalOverdue,
      counts,
    },
    orders,
  })
})

router.post('/orders/:id/payments', allow('finance.edit'), (req, res) => {
  const input = z
    .object({
      amount: z.number().int().positive(),
      method: z.enum(['cash', 'transfer', 'pix', 'card', 'other']).default('cash'),
      note: z.string().trim().max(240).optional(),
      recordedAt: z.string().datetime().optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current || current.status === 'cancelled') return res.sendStatus(404)

  const fin = resolveOrderFinance(current)
  if (input.data.amount > fin.remainingAmount) {
    return res.status(400).json({ error: 'amount_exceeds_remaining' })
  }

  const payment: OrderPayment = {
    id: randomUUID(),
    amount: input.data.amount,
    method: input.data.method,
    note: input.data.note || null,
    recordedBy: req.user.id,
    recordedAt: input.data.recordedAt ?? new Date().toISOString(),
  }

  const payments = [...(current.payments ?? []), payment]
  const paidAmount = fin.paidAmount + input.data.amount
  const paymentStatus: OrderPaymentStatus =
    paidAmount >= current.total ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid'
  const nextStatus =
    paymentStatus === 'paid' && current.status === 'pending' ? 'paid' : current.status

  const updated = db.orders.update(current.id, {
    payments,
    paidAmount,
    paymentStatus,
    status: nextStatus,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.payment_recorded', 'Order', updated.id, {
    paymentId: payment.id,
    amount: payment.amount,
    method: payment.method,
    paymentStatus,
  })

  res.json(updated)
})

router.delete('/orders/:id/payments/:paymentId', allow('finance.edit'), (req, res) => {
  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current) return res.sendStatus(404)

  const existingPayments = current.payments ?? []
  const target = existingPayments.find((p) => p.id === String(req.params.paymentId))
  if (!target) return res.sendStatus(404)

  const payments = existingPayments.filter((p) => p.id !== target.id)
  const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0)
  const paymentStatus: OrderPaymentStatus =
    paidAmount >= current.total && current.total > 0
      ? 'paid'
      : paidAmount > 0
        ? 'partial'
        : 'unpaid'
  const nextStatus =
    current.status === 'paid' && paymentStatus !== 'paid' ? 'pending' : current.status

  const installments = (current.installments ?? []).map((inst) =>
    inst.paymentId === target.id
      ? { ...inst, status: 'pending' as const, paidAt: null, paymentId: null }
      : inst,
  )

  const updated = db.orders.update(current.id, {
    payments,
    installments,
    paidAmount,
    paymentStatus,
    status: nextStatus,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.payment_removed', 'Order', updated.id, {
    paymentId: target.id,
    amount: target.amount,
    paymentStatus,
  })

  res.json(updated)
})

router.post('/orders/:id/revert', allow('finance.edit'), (req, res) => {
  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current || current.status === 'cancelled') return res.sendStatus(404)

  const nextStatus = current.status === 'paid' ? 'pending' : current.status
  const resetInstallments = (current.installments ?? []).map((inst) => ({
    ...inst,
    status: 'pending' as const,
    paidAt: null,
    paymentId: null,
  }))
  const updated = db.orders.update(current.id, {
    payments: [],
    installments: resetInstallments,
    paidAmount: 0,
    paymentStatus: 'unpaid',
    status: nextStatus,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.payments_reverted', 'Order', updated.id, {
    previousPaidAmount: current.paidAmount ?? 0,
  })

  res.json(updated)
})

router.post('/orders/:id/installments', allow('finance.edit'), (req, res) => {
  const autoSchema = z
    .object({
      count: z.number().int().min(1).max(24),
      firstDueDate: z.string().datetime(),
      intervalDays: z.number().int().min(1).max(365).default(30),
    })
    .strict()
  const customSchema = z
    .object({
      items: z
        .array(
          z
            .object({
              amount: z.number().int().positive(),
              dueDate: z.string().datetime(),
            })
            .strict(),
        )
        .min(1)
        .max(24),
    })
    .strict()
  const input = z.union([autoSchema, customSchema]).safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current || current.status === 'cancelled') return res.sendStatus(404)

  const fin = resolveOrderFinance(current)
  if (fin.remainingAmount <= 0) {
    return res.status(400).json({ error: 'no_remaining_balance' })
  }

  let installments: OrderInstallment[]
  if ('items' in input.data) {
    const sum = input.data.items.reduce((s, it) => s + it.amount, 0)
    if (sum > fin.remainingAmount) {
      return res.status(400).json({ error: 'amount_exceeds_remaining' })
    }
    installments = input.data.items.map((it, idx) => ({
      id: randomUUID(),
      number: idx + 1,
      amount: it.amount,
      dueDate: it.dueDate,
      status: 'pending',
      paidAt: null,
      paymentId: null,
    }))
  } else {
    const { count, firstDueDate, intervalDays } = input.data
    const baseAmount = Math.floor(fin.remainingAmount / count)
    const remainder = fin.remainingAmount - baseAmount * count
    const startMs = new Date(firstDueDate).getTime()

    installments = Array.from({ length: count }, (_, idx) => {
      const dueMs = startMs + idx * intervalDays * 86_400_000
      return {
        id: randomUUID(),
        number: idx + 1,
        amount: idx === count - 1 ? baseAmount + remainder : baseAmount,
        dueDate: new Date(dueMs).toISOString(),
        status: 'pending',
        paidAt: null,
        paymentId: null,
      }
    })
  }

  const updated = db.orders.update(current.id, {
    paymentCondition: 'credit',
    dueDate: installments[0]?.dueDate ?? current.dueDate ?? null,
    installments,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.installments_scheduled', 'Order', updated.id, {
    count: installments.length,
  })

  res.json(updated)
})

router.patch('/orders/:id/installments/:installmentId', allow('finance.edit'), (req, res) => {
  const input = z
    .object({
      dueDate: z.string().datetime(),
      amount: z.number().int().positive().optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current || current.status === 'cancelled') return res.sendStatus(404)

  const existingInsts = current.installments ?? []
  const target = existingInsts.find((i) => i.id === String(req.params.installmentId))
  if (!target || target.status !== 'pending') return res.sendStatus(404)

  const installments = existingInsts.map((i) =>
    i.id === target.id
      ? {
          ...i,
          dueDate: input.data.dueDate,
          ...(input.data.amount !== undefined ? { amount: input.data.amount } : {}),
        }
      : i,
  )
  const nextPending = installments.find((i) => i.status === 'pending')

  const updated = db.orders.update(current.id, {
    installments,
    dueDate: nextPending ? nextPending.dueDate : current.dueDate ?? null,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.installment_updated', 'Order', updated.id, {
    installmentId: target.id,
    dueDate: input.data.dueDate,
  })

  res.json(updated)
})

router.post('/orders/:id/installments/:installmentId/pay', allow('finance.edit'), (req, res) => {
  const input = z
    .object({
      method: z.enum(['cash', 'transfer', 'pix', 'card', 'other']).default('cash'),
      note: z.string().trim().max(240).optional(),
    })
    .strict()
    .safeParse(req.body ?? {})
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current || current.status === 'cancelled') return res.sendStatus(404)

  const existingInsts = current.installments ?? []
  const target = existingInsts.find((i) => i.id === String(req.params.installmentId))
  if (!target || target.status === 'paid') return res.sendStatus(404)

  const fin = resolveOrderFinance(current)
  const amount = Math.min(target.amount, fin.remainingAmount)
  if (amount <= 0) return res.status(400).json({ error: 'no_remaining_balance' })

  const nowIso = new Date().toISOString()
  const payment: OrderPayment = {
    id: randomUUID(),
    amount,
    method: input.data.method,
    note: input.data.note || `${target.number}/${existingInsts.length}`,
    recordedBy: req.user.id,
    recordedAt: nowIso,
  }

  const payments = [...(current.payments ?? []), payment]
  const installments = existingInsts.map((i) =>
    i.id === target.id
      ? { ...i, status: 'paid' as const, paidAt: nowIso, paymentId: payment.id }
      : i,
  )
  const paidAmount = fin.paidAmount + amount
  const paymentStatus: OrderPaymentStatus =
    paidAmount >= current.total ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid'
  const nextStatus =
    paymentStatus === 'paid' && current.status === 'pending' ? 'paid' : current.status
  const nextPending = installments.find((i) => i.status === 'pending')

  const updated = db.orders.update(current.id, {
    payments,
    installments,
    paidAmount,
    paymentStatus,
    status: nextStatus,
    dueDate: nextPending ? nextPending.dueDate : current.dueDate ?? null,
  })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.installment_paid', 'Order', updated.id, {
    installmentId: target.id,
    installmentNumber: target.number,
    amount,
    method: input.data.method,
    paymentStatus,
  })

  res.json(updated)
})

router.delete('/orders/:id/installments', allow('finance.edit'), (req, res) => {
  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current) return res.sendStatus(404)

  const updated = db.orders.update(current.id, { installments: [] })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.installments_cleared', 'Order', updated.id, {})
  res.json(updated)
})

router.patch('/orders/:id/due-date', allow('finance.edit'), (req, res) => {
  const input = z
    .object({
      dueDate: z.string().datetime().nullable(),
      paymentCondition: z.enum(['cash', 'credit']).optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.orders.get(String(req.params.id))
  if (!current) return res.sendStatus(404)

  const patch: Partial<Order> = { dueDate: input.data.dueDate }
  if (input.data.paymentCondition) {
    const isInvoiceActive = Boolean(
      current.invoiced &&
        current.invoiceStatus !== 'cancelled' &&
        current.invoiceStatus !== 'credited',
    )
    if (
      isInvoiceActive &&
      input.data.paymentCondition !== (current.paymentCondition ?? 'cash')
    ) {
      return res.status(400).json({ error: 'cannot_change_condition_active_invoice' })
    }
    patch.paymentCondition = input.data.paymentCondition
  }

  const updated = db.orders.update(current.id, patch)
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'finance.due_date_updated', 'Order', updated.id, {
    dueDate: input.data.dueDate,
    paymentCondition: input.data.paymentCondition ?? current.paymentCondition,
  })

  res.json(updated)
})

export default router
