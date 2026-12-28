import { Router } from 'express'
import { customersRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Customer } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const customers = await customersRepo.findAll({ companyId })
  res.json(customers)
})

router.post('/', rbacMiddleware('customers.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const customer = await customersRepo.create({ ...req.body, companyId } as Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(customer)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const customer = await customersRepo.findById(String(req.params.id))
  if (!customer || (customer as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(customer)
})

router.put('/:id', rbacMiddleware('customers.write'), async (req, res) => {
  const customer = await customersRepo.update(String(req.params.id), req.body as Partial<Customer>)
  res.json(customer)
})

router.delete('/:id', rbacMiddleware('customers.write'), async (req, res) => {
  const deleted = await customersRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router