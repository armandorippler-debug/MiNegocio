import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import { resource, text } from './resource.ts'
import type { OrderItem, Quote, QuoteItem } from '../../../shared/types.ts'

const fields = z
  .object({
    customerId: text,
    validUntil: z
      .string()
      .datetime()
      .default(() => new Date(Date.now() + 7 * 86_400_000).toISOString()),
  })
  .strict()

const baseRouter = resource<Quote>((db) => db.quotes, {
  permissions: ['quotes.view', 'quotes.create', 'quotes.edit', 'quotes.delete'],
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
  removable: (_db, _user, row) => !row.convertedToOrderId && row.status !== 'converted',
})

const router = Router()

const fromCartSchema = z
  .object({
    customerName: z.string().trim().min(2).max(120),
    customerPhone: z.string().trim().min(5).max(40),
    customerEmail: z.string().email().optional(),
    customerAddress: z.string().trim().max(240).optional(),
    customerCity: z.string().trim().max(120).optional(),
    validUntil: z.string().datetime().optional(),
    items: z
      .array(
        z
          .object({
            productId: z.string().min(1),
            variantId: z.string().nullable().optional(),
            quantity: z.number().int().min(1).max(999),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict()

router.post('/from-cart', allow('quotes.create'), (req, res) => {
  const input = fromCartSchema.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const { customerName, customerPhone, customerEmail, customerAddress, customerCity, validUntil, items } =
    input.data

  let customer =
    (customerEmail
      ? db.customers
          .list()
          .find((c) => c.email && c.email.toLowerCase() === customerEmail.toLowerCase())
      : undefined) ||
    db.customers
      .list()
      .find((c) => c.phone.replace(/\D/g, '') === customerPhone.replace(/\D/g, ''))

  if (!customer) {
    customer = db.customers.create({
      name: customerName,
      email: customerEmail || '',
      phone: customerPhone,
      document: null,
      address:
        customerAddress || customerCity
          ? { street: customerAddress || '', city: customerCity || '' }
          : null,
    })
  }

  const quoteId = randomUUID()
  const quoteItems: QuoteItem[] = []
  let total = 0

  for (const row of items) {
    const product = db.products.get(row.productId)
    if (!product) return res.sendStatus(400)
    const variant = row.variantId
      ? product.variants.find((v) => v.id === row.variantId) ?? null
      : null
    const unitPrice = variant ? variant.price : (product.promoPrice ?? product.salePrice)
    const lineTotal = unitPrice * row.quantity
    total += lineTotal
    quoteItems.push({
      id: randomUUID(),
      quoteId,
      productId: product.id,
      variantId: variant ? variant.id : null,
      name: variant ? `${product.name} (${variant.value})` : product.name,
      sku: variant?.sku || product.sku,
      price: unitPrice,
      quantity: row.quantity,
      total: lineTotal,
    })
  }

  const created = db.quotes.create({
    customerId: customer.id,
    sellerId: req.user.id,
    status: 'draft',
    validUntil: validUntil ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
    items: quoteItems,
    total,
    convertedToOrderId: null,
  })

  recordAudit(req.user.companyId!, req.user.id, 'quote.created_from_cart', 'Quote', created.id, {
    customerId: customer.id,
    total,
    itemsCount: quoteItems.length,
  })

  res.status(201).json(created)
})

router.patch('/:id/status', allow('quotes.edit'), (req, res) => {
  const input = z
    .object({ status: z.enum(['draft', 'sent', 'accepted', 'expired']) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const current = db.quotes.get(String(req.params.id))
  if (
    !current ||
    (current.sellerId !== req.user.id && !req.user.permissions.includes('otherEmployeesSales.view'))
  ) {
    return res.sendStatus(404)
  }
  if (current.status === 'converted') return res.status(400).json({ error: 'already_converted' })

  const updated = db.quotes.update(current.id, { status: input.data.status })
  if (!updated) return res.sendStatus(404)

  recordAudit(req.user.companyId!, req.user.id, 'quote.status_updated', 'Quote', updated.id, {
    status: input.data.status,
  })
  res.json(updated)
})

router.post('/:id/convert', allow('orders.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company) return res.sendStatus(404)

  const db = tenant(company.id)
  const current = db.quotes.get(String(req.params.id))
  if (
    !current ||
    (current.sellerId !== req.user.id && !req.user.permissions.includes('otherEmployeesSales.view'))
  ) {
    return res.sendStatus(404)
  }
  if (current.convertedToOrderId || current.status === 'converted') {
    return res.status(400).json({ error: 'already_converted' })
  }

  const orderId = randomUUID()
  const orderItems: OrderItem[] = current.items.map((it) => ({
    id: randomUUID(),
    orderId,
    productId: it.productId,
    variantId: it.variantId,
    name: it.name,
    sku: it.sku,
    price: it.price,
    quantity: it.quantity,
    total: it.total,
  }))

  const order = db.orders.create({
    customerId: current.customerId,
    sellerId: req.user.id,
    channel: 'admin',
    status: 'pending',
    items: orderItems,
    subtotal: current.total,
    discount: 0,
    total: current.total,
    currency: company.currency,
    paymentStatus: 'unpaid',
    paidAmount: 0,
  })

  const quote = db.quotes.update(current.id, {
    status: 'converted',
    convertedToOrderId: order.id,
  })

  recordAudit(company.id, req.user.id, 'quote.converted_to_order', 'Quote', current.id, {
    orderId: order.id,
    total: order.total,
  })

  res.status(201).json({ quote, order })
})

router.post('/bulk-delete', allow('quotes.delete'), (req, res) => {
  const input = z
    .object({ ids: z.array(z.string().min(1)).min(1).max(200) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const canSeeAll = req.user.permissions.includes('otherEmployeesSales.view')
  const deletedIds: string[] = []
  const blockedIds: string[] = []

  for (const id of [...new Set(input.data.ids)]) {
    const row = db.quotes.get(id)
    if (!row || (row.sellerId !== req.user.id && !canSeeAll)) continue
    if (row.convertedToOrderId || row.status === 'converted') {
      blockedIds.push(id)
      continue
    }
    if (db.quotes.delete(id)) deletedIds.push(id)
  }

  if (deletedIds.length) {
    recordAudit(req.user.companyId!, req.user.id, 'quote.bulk_deleted', 'Quote', deletedIds[0], {
      deletedIds,
      blockedIds,
    })
  }
  res.json({ deletedIds, blockedIds })
})

router.use(baseRouter)

export default router
