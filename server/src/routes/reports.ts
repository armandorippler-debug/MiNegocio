import { Router } from 'express'
import { allow } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'

const router = Router()

router.get('/summary', allow('reports.view'), ({ user }, res) => {
  const company = companies.get(user.companyId!)
  if (!company) return res.sendStatus(404)
  const db = tenant(company.id)
  const orders = db.orders.list()
  const products = db.products.list()
  const customers = db.customers.list()

  const totalSales = orders.reduce((sum, o) => sum + o.total, 0)
  const averageTicket = orders.length ? Math.round(totalSales / orders.length) : 0

  const byChannel = orders.reduce<Record<string, { count: number; total: number }>>((acc, o) => {
    const entry = acc[o.channel] ?? { count: 0, total: 0 }
    entry.count += 1
    entry.total += o.total
    acc[o.channel] = entry
    return acc
  }, {})

  const lowStock = products
    .filter((p) => p.stock <= 15)
    .map((p) => ({ id: p.id, name: p.name, sku: p.sku, stock: p.stock }))

  res.json({
    currency: company.currency,
    totalSales,
    ordersCount: orders.length,
    averageTicket,
    customersCount: customers.length,
    productsCount: products.length,
    publishedProducts: products.filter((p) => p.status === 'published').length,
    byChannel,
    lowStock,
  })
})

export default router
