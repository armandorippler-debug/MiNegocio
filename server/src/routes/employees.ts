import { Router } from 'express'
import { employeesRepo } from '../repositories/mockRepository'
import { authMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Employee } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const employees = await employeesRepo.findAll({ companyId })
  res.json(employees)
})

router.post('/', rbacMiddleware('users.create'), async (req, res) => {
  const companyId = (req as any).companyId
  const employee = await employeesRepo.create({ ...req.body, companyId } as Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(employee)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const employee = await employeesRepo.findById(String(req.params.id))
  if (!employee || employee.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(employee)
})

router.put('/:id', rbacMiddleware('users.edit'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const employee = await employeesRepo.findById(String(req.params.id))
  if (!employee || employee.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const updated = await employeesRepo.update(String(req.params.id), req.body as Partial<Employee>)
  res.json(updated)
})

router.patch('/:id/status', rbacMiddleware('users.edit'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const employee = await employeesRepo.findById(String(req.params.id))
  if (!employee || employee.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const { status } = req.body as { status: Employee['status'] }
  const updated = await employeesRepo.update(String(req.params.id), { status })
  res.json(updated)
})

router.delete('/:id', rbacMiddleware('users.deactivate'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const employee = await employeesRepo.findById(String(req.params.id))
  if (!employee || employee.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const deleted = await employeesRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router
