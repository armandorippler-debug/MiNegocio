import { Router } from 'express'
import { companiesRepo } from '../repositories/mockRepository'
import { authMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Company } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)

router.get('/', async (req, res) => {
  const user = (req as any).user
  const companyId = String((req as any).companyId)

  if (user.role === 'super_admin') {
    const companies = await companiesRepo.findAll()
    res.json(companies)
    return
  }

  const company = await companiesRepo.findById(companyId)
  res.json(company ? [company] : [])
})

router.post('/', rbacMiddleware('companies.create'), async (req, res) => {
  const company = await companiesRepo.create(req.body as Omit<Company, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(company)
})

router.get('/:id', async (req, res) => {
  const user = (req as any).user
  const company = await companiesRepo.findById(String(req.params.id))

  if (!company) {
    return res.status(404).json({ error: 'Not found' })
  }

  if (user.role !== 'super_admin' && company.id !== (req as any).companyId) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  res.json(company)
})

router.put('/:id', rbacMiddleware('companies.edit'), async (req, res) => {
  const user = (req as any).user
  const company = await companiesRepo.findById(String(req.params.id))

  if (!company) {
    return res.status(404).json({ error: 'Not found' })
  }

  if (user.role !== 'super_admin' && company.id !== (req as any).companyId) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const updated = await companiesRepo.update(String(req.params.id), req.body as Partial<Company>)
  res.json(updated)
})

router.patch('/:id/status', rbacMiddleware('companies.edit'), async (req, res) => {
  const user = (req as any).user
  const company = await companiesRepo.findById(String(req.params.id))

  if (!company) {
    return res.status(404).json({ error: 'Not found' })
  }

  if (user.role !== 'super_admin' && company.id !== (req as any).companyId) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const { status } = req.body as { status: Company['status'] }
  const updated = await companiesRepo.update(String(req.params.id), { status })
  res.json(updated)
})

export default router