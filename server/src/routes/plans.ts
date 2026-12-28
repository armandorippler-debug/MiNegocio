import { Router } from 'express'
import { plansRepo } from '../repositories/mockRepository'
import { authMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Plan } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)

router.get('/', async (_req, res) => {
  const plans = await plansRepo.findAll()
  res.json(plans)
})

router.post('/', rbacMiddleware('companies.create'), async (req, res) => {
  const plan = await plansRepo.create(req.body as Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(plan)
})

router.get('/:id', async (req, res) => {
  const plan = await plansRepo.findById(String(req.params.id))
  if (!plan) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(plan)
})

router.put('/:id', rbacMiddleware('companies.edit'), async (req, res) => {
  const plan = await plansRepo.findById(String(req.params.id))
  if (!plan) {
    return res.status(404).json({ error: 'Not found' })
  }
  const updated = await plansRepo.update(String(req.params.id), req.body as Partial<Plan>)
  res.json(updated)
})

export default router
