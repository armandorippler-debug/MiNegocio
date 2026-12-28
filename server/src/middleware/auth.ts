import { randomBytes } from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { companies, platformUsers, tenant, seed } from '../repositories/mockRepository.ts'
import { isPermission, platformOnly } from '../../../shared/permissions.ts'
import type { User } from '../../../shared/types.ts'

declare global {
  namespace Express {
    interface Request {
      user: User
    }
  }
}
const demo = ['development', 'test'].includes(process.env.NODE_ENV ?? '')
const accounts = demo ? await import('../../../shared/mockData.ts') : null
if (accounts) seed(accounts)
type Identity = { id: string; companyId: string | null }
const sessions = new Map<string, Identity & { expires: number }>()
function resolve({ id, companyId }: Identity) {
  if (!companyId) {
    const user = platformUsers.get(id)
    if (user?.role === 'super_admin' && user.status === 'active' && !user.companyId) {
      user.permissions = user.permissions.filter(
        (p) =>
          isPermission(p) && ['companies', 'subscription', 'finance', 'reports'].includes(p.split('.')[0]),
      )
      return user
    }
    return
  }
  if (companies.get(companyId)?.status !== 'active') return
  const db = tenant(companyId)
  const u = db.users.get(id)
  if (!u || u.status !== 'active' || u.role === 'super_admin') return
  if (u.role === 'buyer') u.permissions = []
  else if (u.role === 'employee') {
    const emp = db.employees.list().find((e) => e.userId === id)
    if (emp?.status !== 'active') return
    u.permissions = [...new Set(emp.roleIds.flatMap((r) => db.roles.get(r)?.permissions ?? []))]
  } else if (u.role !== 'company_admin') return
  u.permissions = u.permissions.filter((p) => isPermission(p) && !platformOnly.includes(p))
  return u
}
const credentials = z.object({ email: z.string().email(), password: z.string().min(1) }).strict()
export function revokeUser(id: string) {
  for (const [key, s] of sessions) if (s.id === id) sessions.delete(key)
}
export function revokeCompany(id: string) {
  for (const [key, s] of sessions) if (s.companyId === id) sessions.delete(key)
}
export const auth = Router()
auth.post('/login', (req, res) => {
  if (!accounts || req.get('x-company-id') !== undefined) return res.sendStatus(403)
  const input = credentials.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const account = accounts.DEMO_ACCOUNTS.find(
    (a) => a.email === input.data.email && a.password === input.data.password,
  )
  const user = account && resolve(account)
  if (!user || user.email !== input.data.email) return res.sendStatus(401)
  const token = randomBytes(32).toString('hex')
  for (const [key, s] of sessions) if (s.expires <= Date.now()) sessions.delete(key)
  sessions.set(token, { id: user.id, companyId: user.companyId, expires: Date.now() + 3600000 })
  res.json({ token, user })
})
export const authenticate: RequestHandler = (req, res, next) => {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization') ?? '')?.[1] ?? ''
  const session = sessions.get(token)
  const user = session && session.expires > Date.now() && resolve(session)
  if (!user) {
    sessions.delete(token)
    return res.sendStatus(401)
  }
  if (req.get('x-company-id') !== undefined) return res.sendStatus(403)
  req.user = user
  res.locals.token = token
  next()
}
auth.get('/session', authenticate, (req, res) => res.json(req.user))
auth.post('/logout', authenticate, (_req, res) => {
  sessions.delete(res.locals.token)
  res.json({ ok: true })
})
