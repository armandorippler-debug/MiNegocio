import { Router } from 'express'
import { authMiddleware } from '../middleware/auth'
import { ALL_PERMISSIONS } from '../../../shared/mockData'

const router = Router()

router.use(authMiddleware)

router.get('/', (_req, res) => {
  const permissions = Object.entries(ALL_PERMISSIONS).map(([key, value]) => ({
    key,
    ...value,
  }))
  res.json(permissions)
})

export default router
