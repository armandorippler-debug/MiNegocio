import { Router } from 'express'
import { z } from 'zod'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { language, text } from './resource.ts'

const router = Router()

router.use((req, res, next) => {
  if (req.user.role !== 'buyer' || !req.user.companyId) return res.sendStatus(403)
  next()
})

router.get('/store', (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company) return res.sendStatus(404)
  res.json({
    id: company.id,
    name: company.name,
    slug: company.slug,
    currency: company.currency,
    settings: company.settings,
  })
})

router.get('/orders', (req, res) => {
  const db = tenant(req.user.companyId!)
  const myCustomerIds = new Set(
    db.customers
      .list()
      .filter((c) => c.email && c.email.toLowerCase() === req.user.email.toLowerCase())
      .map((c) => c.id),
  )
  const orders = db.orders
    .list()
    .filter((o) => myCustomerIds.has(o.customerId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json(orders)
})

router.get('/profile', (req, res) => {
  const db = tenant(req.user.companyId!)
  const customer = db.customers
    .list()
    .find((c) => c.email && c.email.toLowerCase() === req.user.email.toLowerCase())
  res.json({
    name: req.user.name,
    phone: req.user.phone,
    email: req.user.email,
    language: req.user.language,
    address: customer?.address ?? null,
  })
})

router.put('/profile', (req, res) => {
  const input = z
    .object({
      name: text,
      phone: z.string().max(40).default(''),
      language,
      address: z
        .object({
          street: z.string().trim().max(240).default(''),
          city: z.string().trim().max(120).default(''),
        })
        .optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const db = tenant(req.user.companyId!)
  const { address, ...userPatch } = input.data
  const updated = db.users.update(req.user.id, userPatch)
  if (!updated) return res.sendStatus(404)
  let savedAddress: Record<string, string> | null = null
  if (address) {
    const cleanAddr =
      address.street || address.city ? { street: address.street, city: address.city } : null
    savedAddress = cleanAddr
    const existing = db.customers
      .list()
      .find((c) => c.email && c.email.toLowerCase() === req.user.email.toLowerCase())
    if (existing) {
      db.customers.update(existing.id, {
        name: userPatch.name,
        phone: userPatch.phone,
        address: cleanAddr,
      })
    } else {
      db.customers.create({
        name: userPatch.name,
        email: req.user.email,
        phone: userPatch.phone,
        document: null,
        address: cleanAddr,
      })
    }
  }
  res.json({ ...updated, address: savedAddress })
})

export default router
