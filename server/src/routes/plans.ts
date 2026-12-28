import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { plans } from '../repositories/mockRepository.ts'
import { text } from './resource.ts'
const router = Router()
const quota = z.number().int().safe().nonnegative()
const fields = z
  .object({
    name: text,
    price: quota,
    currency: z.enum(['BRL', 'PYG', 'USD']),
    active: z.boolean(),
    features: z.array(text),
    limits: z
      .object({
        storage: quota,
        products: quota,
        sellers: quota,
        users: quota,
        modules: z.array(text),
        additionalResources: z.array(text),
      })
      .strict(),
  })
  .strict()
router.get('/', allow('subscription.view', 'platform'), (_, res) => res.json(plans.list()))
router.get('/:id', allow('subscription.view', 'platform'), (req, res) => {
  const item = plans.get(String(req.params.id))
  if (!item) return res.sendStatus(404)
  res.json(item)
})
router.post('/', allow('subscription.manage', 'platform'), (req, res) => {
  const input = fields.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  res.status(201).json(plans.create(input.data))
})
router.put('/:id', allow('subscription.manage', 'platform'), (req, res) => {
  const input = fields.partial().safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const item = plans.update(String(req.params.id), input.data)
  if (!item) return res.sendStatus(404)
  res.json(item)
})
export default router
