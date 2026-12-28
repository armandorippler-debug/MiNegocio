import { Router } from 'express'
import { allow } from '../middleware/rbac.ts'
import { ALL_PERMISSIONS } from '../../../shared/permissions.ts'
const router = Router()
router.get('/', allow('permissions.view'), (req, res) => {
  res.json(req.user.permissions.map((key) => ({ key, ...ALL_PERMISSIONS[key] })))
})
export default router
