import { Router } from 'express'
import { companiesRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import type { Company } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (_req, res) => {
  const companyId = String((_req as any).companyId)
  const company = await companiesRepo.findById(companyId)
  res.json(company)
})

router.put('/', async (req, res) => {
  const companyId = (req as any).companyId
  const updates = req.body as Partial<Company>
  const company = await companiesRepo.update(companyId, updates)
  res.json(company)
})

export default router