import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { loginBuyerAccount, registerBuyerAccount } from '../middleware/auth.ts'
import type { OrderItem, Product } from '../../../shared/types.ts'

function findStore(slug: string) {
  const company = companies
    .list()
    .find((c) => c.slug === slug && c.status === 'active' && c.limits.modules.includes('virtualStore'))
  return company ?? null
}

function publicProduct(p: Product) {
  const { costPrice: _cost, ...rest } = p
  return rest
}

const router = Router()

router.get('/:slug', (req, res) => {
  const company = findStore(String(req.params.slug).toLowerCase())
  if (!company) return res.sendStatus(404)
  const db = tenant(company.id)
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''
  const category = typeof req.query.category === 'string' ? req.query.category : ''
  const brand = typeof req.query.brand === 'string' ? req.query.brand : ''

  const products = db.products
    .list()
    .filter((p) => p.status === 'published')
    .filter((p) => !category || p.categoryId === category || p.subcategoryId === category)
    .filter((p) => !brand || p.brand === brand)
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    )
    .map(publicProduct)

  res.json({
    store: {
      id: company.id,
      name: company.name,
      slug: company.slug,
      country: company.country,
      currency: company.currency,
      language: company.language,
      settings: {
        ...company.settings,
        contactInfo: {
          phone: company.phone || company.settings.contactInfo?.phone || '',
          whatsapp: company.whatsapp || company.settings.contactInfo?.whatsapp || '',
          email: company.email || company.settings.contactInfo?.email || '',
          address: company.address || company.settings.contactInfo?.address || '',
        },
      },
    },
    categories: db.categories.list().filter((c) => c.active !== false),
    products,
  })
})

router.get('/:slug/products/:id', (req, res) => {
  const company = findStore(String(req.params.slug).toLowerCase())
  if (!company) return res.sendStatus(404)
  const product = tenant(company.id).products.get(String(req.params.id))
  if (!product || product.status !== 'published') return res.sendStatus(404)
  res.json(publicProduct(product))
})

const checkoutSchema = z
  .object({
    customerName: z.string().trim().min(2).max(120),
    customerPhone: z.string().trim().min(5).max(40),
    customerEmail: z.string().email().optional(),
    customerAddress: z.string().trim().max(240).optional(),
    customerCity: z.string().trim().max(120).optional(),
    items: z
      .array(
        z
          .object({
            productId: z.string().min(1),
            variantId: z.string().nullable().optional(),
            quantity: z.number().int().min(1).max(99),
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict()

router.post('/:slug/orders', (req, res) => {
  const company = findStore(String(req.params.slug).toLowerCase())
  if (!company) return res.sendStatus(404)
  const parsed = checkoutSchema.safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  const db = tenant(company.id)
  const resolvedItems: OrderItem[] = []
  let subtotal = 0

  for (const entry of parsed.data.items) {
    const product = db.products.get(entry.productId)
    if (!product || product.status !== 'published') return res.sendStatus(400)
    const variant = entry.variantId
      ? product.variants.find((v) => v.id === entry.variantId)
      : undefined
    if (entry.variantId && !variant) return res.sendStatus(400)

    const unitPrice = variant ? variant.price : (product.promoPrice ?? product.salePrice)
    const total = unitPrice * entry.quantity
    subtotal += total
    resolvedItems.push({
      id: randomUUID(),
      orderId: '',
      productId: product.id,
      variantId: variant?.id ?? null,
      name: variant ? `${product.name} (${variant.value})` : product.name,
      sku: variant ? variant.sku : product.sku,
      price: unitPrice,
      quantity: entry.quantity,
      total,
    })
  }

  const customer = db.customers.create({
    name: parsed.data.customerName,
    phone: parsed.data.customerPhone,
    email: parsed.data.customerEmail ?? '',
    document: null,
    address:
      parsed.data.customerAddress || parsed.data.customerCity
        ? {
            street: parsed.data.customerAddress ?? '',
            city: parsed.data.customerCity ?? '',
          }
        : null,
  })

  const order = db.orders.create({
    customerId: customer.id,
    sellerId: null,
    channel: 'virtual_store',
    status: 'pending',
    items: resolvedItems,
    subtotal,
    discount: 0,
    total: subtotal,
    currency: company.currency,
  })

  res.status(201).json(order)
})

const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(160),
    phone: z.string().trim().max(40).default(''),
    password: z.string().min(6).max(128),
    address: z.string().trim().max(240).optional(),
    city: z.string().trim().max(120).optional(),
  })
  .strict()

router.post('/:slug/register', (req, res) => {
  const company = companies.list().find((c) => c.slug === req.params.slug && c.status === 'active')
  if (!company) return res.sendStatus(404)
  const input = registerSchema.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const result = registerBuyerAccount(company.id, input.data)
  if (result === 'not_found') return res.sendStatus(404)
  if (result === 'conflict') return res.sendStatus(409)
  res.status(201).json(result)
})

router.post('/:slug/login', (req, res) => {
  const company = companies.list().find((c) => c.slug === req.params.slug && c.status === 'active')
  if (!company) return res.sendStatus(404)
  const input = z
    .object({ email: z.string().trim().email(), password: z.string().min(1) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const result = loginBuyerAccount(company.id, input.data.email, input.data.password)
  if (!result) return res.sendStatus(401)
  res.json(result)
})

export default router
