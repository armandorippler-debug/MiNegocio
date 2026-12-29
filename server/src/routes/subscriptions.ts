import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { companies, plans, tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import type { User } from '../../../shared/types.ts'
const router = Router()
function visible(user: User) {
  return user.role === 'super_admin'
    ? companies.list().flatMap((c) => tenant(c.id).subscriptions.list())
    : tenant(user.companyId!).subscriptions.list()
}
router.get('/', allow('subscription.view', 'both'), ({ user }, res) => res.json(visible(user)))
router.get('/:id', allow('subscription.view', 'both'), (req, res) => {
  const item = visible(req.user).find((s) => s.id === req.params.id)
  if (!item) return res.sendStatus(404)
  res.json(item)
})
router.put('/:id', allow('subscription.manage', 'platform'), (req, res) => {
  const item = visible(req.user).find((s) => s.id === req.params.id)
  if (!item) return res.sendStatus(404)
  const input = z
    .object({ planId: z.string().refine((id) => !!plans.get(id)) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const plan = plans.get(input.data.planId)!
  const updated = tenant(item.companyId).subscriptions.update(item.id, {
    planId: plan.id,
    modulesEnabled: [...plan.limits.modules],
  })
  companies.update(item.companyId, {
    plan: plan.id.replace(/^plan-/, ''),
    limits: structuredClone(plan.limits),
  })
  recordAudit(item.companyId, req.user.id, 'subscription.plan_changed', 'Subscription', item.id, {
    planId: plan.id,
  })
  res.json(updated)
})
export default router
