import { Router } from 'express'
import { subscriptionsRepo } from '../repositories/mockRepository'
import { authMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Subscription } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const subscriptions = await subscriptionsRepo.findAll({ companyId })
  res.json(subscriptions)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const subscription = await subscriptionsRepo.findById(String(req.params.id))
  if (!subscription || subscription.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(subscription)
})

router.put('/:id', rbacMiddleware('subscription.manage'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const subscription = await subscriptionsRepo.findById(String(req.params.id))
  if (!subscription || subscription.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const updated = await subscriptionsRepo.update(String(req.params.id), req.body as Partial<Subscription>)
  res.json(updated)
})

export default router
