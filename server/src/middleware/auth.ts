import { type Request, type Response, type NextFunction } from 'express'

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authorization = req.headers.authorization

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const token = authorization.substring(7)

  try {
    const user = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'))
    ;(req as any).user = user
    ;(req as any).companyId = user.companyId
    next()
  } catch {
    return res.status(401).json({ error: 'Invalid token' })
  }
}

export function tenantMiddleware(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user
  const tokenCompanyId = user?.companyId

  const header = req.headers['x-company-id'] as string | string[] | undefined
  const headerCompanyId = Array.isArray(header) ? header[0] : header

  if (!headerCompanyId) {
    return res.status(400).json({ error: 'companyId is required' })
  }

  // Prevent header spoofing: the header must match the companyId from the auth token
  if (tokenCompanyId && headerCompanyId !== tokenCompanyId) {
    return res.status(403).json({ error: 'companyId does not match authenticated company' })
  }

  ;(req as any).companyId = headerCompanyId
  next()
}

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