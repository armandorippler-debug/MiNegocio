import { type Request, type Response, type NextFunction } from 'express'

export function rbacMiddleware(requiredPermission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user

    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const permissions: string[] = user.permissions || []

    if (!permissions.includes(requiredPermission)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    next()
  }
}