import type { RequestHandler } from 'express'
import type { Permission } from '../../../shared/permissions.ts'
export function allow(
  permission: Permission,
  scope: 'tenant' | 'platform' | 'both' = 'tenant',
): RequestHandler {
  return ({ user }, res, next) => {
    const platform = user.role === 'super_admin'
    if (
      user.role === 'buyer' ||
      (scope !== 'both' && platform !== (scope === 'platform')) ||
      !user.permissions.includes(permission)
    )
      return res.sendStatus(403)
    next()
  }
}
