import { Router } from 'express'
import { allow } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'

export function recordAudit(
  companyId: string,
  userId: string,
  action: string,
  entity: string,
  entityId: string,
  metadata: Record<string, unknown> | null = null,
) {
  return tenant(companyId).activityLogs.create({
    userId,
    action,
    entity,
    entityId,
    metadata,
  })
}

const router = Router()

router.get('/', allow('reports.view', 'both'), ({ user }, res) => {
  const logs =
    user.role === 'super_admin'
      ? companies.list().flatMap((c) => tenant(c.id).activityLogs.list())
      : tenant(user.companyId!).activityLogs.list()
  logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json(logs)
})

export default router
