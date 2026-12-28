import { Router } from 'express'
import { rolesRepo } from '../repositories/mockRepository'
import { authMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { Role } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const roles = await rolesRepo.findAll({ companyId })
  res.json(roles)
})

router.post('/', rbacMiddleware('roles.create'), async (req, res) => {
  const companyId = (req as any).companyId
  const role = await rolesRepo.create({ ...req.body, companyId } as Omit<Role, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(role)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const role = await rolesRepo.findById(String(req.params.id))
  if (!role || role.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(role)
})

router.put('/:id', rbacMiddleware('roles.edit'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const role = await rolesRepo.findById(String(req.params.id))
  if (!role || role.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const updated = await rolesRepo.update(String(req.params.id), req.body as Partial<Role>)
  res.json(updated)
})

router.delete('/:id', rbacMiddleware('roles.delete'), async (req, res) => {
  const companyId = String((req as any).companyId)
  const role = await rolesRepo.findById(String(req.params.id))
  if (!role || role.companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  const deleted = await rolesRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router
