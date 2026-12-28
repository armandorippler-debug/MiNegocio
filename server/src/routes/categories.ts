import { Router } from 'express'
import { categoriesRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Category } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const categories = await categoriesRepo.findAll({ companyId })
  res.json(categories)
})

router.post('/', rbacMiddleware('categories.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const category = await categoriesRepo.create({ ...req.body, companyId } as Omit<Category, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(category)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const category = await categoriesRepo.findById(String(req.params.id))
  if (!category || (category as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(category)
})

router.put('/:id', rbacMiddleware('categories.write'), async (req, res) => {
  const category = await categoriesRepo.update(String(req.params.id), req.body as Partial<Category>)
  res.json(category)
})

router.delete('/:id', rbacMiddleware('categories.write'), async (req, res) => {
  const deleted = await categoriesRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router