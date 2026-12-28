import { Router } from 'express'
import { quotesRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Quote } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const quotes = await quotesRepo.findAll({ companyId })
  res.json(quotes)
})

router.post('/', rbacMiddleware('quotes.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const quote = await quotesRepo.create({ ...req.body, companyId } as Omit<Quote, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(quote)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const quote = await quotesRepo.findById(String(req.params.id))
  if (!quote || (quote as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(quote)
})

router.put('/:id', rbacMiddleware('quotes.write'), async (req, res) => {
  const quote = await quotesRepo.update(String(req.params.id), req.body as Partial<Quote>)
  res.json(quote)
})

export default router