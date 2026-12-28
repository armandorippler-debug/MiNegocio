import { type Request, type Response, type NextFunction } from 'express'
import { companiesRepo, subscriptionsRepo } from '../repositories/mockRepository'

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

  if (!headerCompanyId && tokenCompanyId) {
    return res.status(400).json({ error: 'companyId is required' })
  }

  // Prevent header spoofing: the header must match the companyId from the auth token
  if (tokenCompanyId && headerCompanyId !== tokenCompanyId) {
    return res.status(403).json({ error: 'companyId does not match authenticated company' })
  }

  ;(req as any).companyId = headerCompanyId || tokenCompanyId || null
  next()
}

export async function companyStatusMiddleware(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user

  // Super admins bypass company status checks
  if (user.role === 'super_admin') {
    return next()
  }

  const companyId = (req as any).companyId
  if (!companyId) {
    return res.status(403).json({ error: 'No company associated' })
  }

  const company = await companiesRepo.findById(String(companyId))
  if (!company) {
    return res.status(404).json({ error: 'Company not found' })
  }

  if (company.status === 'suspended') {
    return res.status(403).json({ error: 'Company is suspended' })
  }

  if (company.status === 'cancelled') {
    return res.status(403).json({ error: 'Company is cancelled' })
  }

  next()
}

export async function planLimitsMiddleware(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user

  if (user.role === 'super_admin') {
    return next()
  }

  const companyId = (req as any).companyId
  if (!companyId) {
    return next()
  }

  const subscription = await subscriptionsRepo.findAll({ companyId })
  const sub = subscription[0]

  if (!sub || sub.status !== 'active') {
    return res.status(403).json({ error: 'Subscription is not active' })
  }

  next()
}

export function moduleAccessMiddleware(module: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user

    if (user.role === 'super_admin') {
      return next()
    }

    const companyId = (req as any).companyId
    if (!companyId) {
      return res.status(403).json({ error: 'No company associated' })
    }

    const subscription = await subscriptionsRepo.findAll({ companyId })
    const sub = subscription[0]

    if (!sub || !sub.modulesEnabled.includes(module)) {
      return res.status(403).json({ error: `Module ${module} is not enabled for this company` })
    }

    next()
  }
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