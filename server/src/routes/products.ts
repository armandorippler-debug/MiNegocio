import { Router } from 'express'
import { productsRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Product } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const products = await productsRepo.findAll({ companyId })
  res.json(products)
})

router.post('/', rbacMiddleware('products.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const product = await productsRepo.create({ ...req.body, companyId } as Omit<Product, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(product)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const product = await productsRepo.findById(String(req.params.id))
  if (!product || (product as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(product)
})

router.put('/:id', rbacMiddleware('products.write'), async (req, res) => {
  const product = await productsRepo.update(String(req.params.id), req.body as Partial<Product>)
  res.json(product)
})

router.delete('/:id', rbacMiddleware('products.write'), async (req, res) => {
  const deleted = await productsRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router