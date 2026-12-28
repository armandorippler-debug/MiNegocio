import { Router } from 'express'
import { ordersRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Order } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const orders = await ordersRepo.findAll({ companyId })
  res.json(orders)
})

router.post('/', rbacMiddleware('orders.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const order = await ordersRepo.create({ ...req.body, companyId } as Omit<Order, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(order)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const order = await ordersRepo.findById(String(req.params.id))
  if (!order || (order as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(order)
})

router.put('/:id', rbacMiddleware('orders.write'), async (req, res) => {
  const order = await ordersRepo.update(String(req.params.id), req.body as Partial<Order>)
  res.json(order)
})

export default router