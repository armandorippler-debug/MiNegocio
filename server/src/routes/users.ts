import { Router } from 'express'
import { usersRepo } from '../repositories/mockRepository'
import { authMiddleware, tenantMiddleware } from '../middleware/auth'
import { rbacMiddleware } from '../middleware/rbac'
import type { User } from '../../../shared/types'

const router = Router()

router.use(authMiddleware)
router.use(tenantMiddleware)

router.get('/', async (req, res) => {
  const companyId = String((req as any).companyId)
  const users = await usersRepo.findAll({ companyId })
  res.json(users)
})

router.post('/', rbacMiddleware('users.write'), async (req, res) => {
  const companyId = (req as any).companyId
  const user = await usersRepo.create({ ...req.body, companyId } as Omit<User, 'id' | 'createdAt' | 'updatedAt'>)
  res.status(201).json(user)
})

router.get('/:id', async (req, res) => {
  const companyId = String((req as any).companyId)
  const user = await usersRepo.findById(String(req.params.id))
  if (!user || (user as unknown as Record<string, unknown>).companyId !== companyId) {
    return res.status(404).json({ error: 'Not found' })
  }
  res.json(user)
})

router.put('/:id', rbacMiddleware('users.write'), async (req, res) => {
  const user = await usersRepo.update(String(req.params.id), req.body as Partial<User>)
  res.json(user)
})

router.delete('/:id', rbacMiddleware('users.write'), async (req, res) => {
  const deleted = await usersRepo.delete(String(req.params.id))
  res.json({ deleted })
})

export default router