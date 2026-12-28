import { revokeCompany } from '../middleware/auth.ts'
import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { companies } from '../repositories/mockRepository.ts'
import { text } from './resource.ts'
import { REGIONAL_PRESETS } from '../../../shared/regional.ts'
import { plans } from '../repositories/mockRepository.ts'
import type { RegionalSettings, User, Company } from '../../../shared/types.ts'
function scope(user: User) {
  return user.role === 'super_admin' ? companies : companies.forCompany(user.companyId!)
}
function present(row: Company, user: User) {
  if (user.role === 'super_admin' || user.permissions.includes('subscription.view')) return row
  const { plan, subscriptionStatus, limits, adminUserId, ...publicSettings } = row
  return publicSettings
}
const router = Router()
const fields = z
  .object({
    name: text,
    legalName: text,
    phone: text,
    whatsapp: text,
    address: text,
    email: z.string().email(),
  })
  .strict()
const registration = fields.extend({ country: z.enum(['BR', 'PY']), taxId: text, slug: text, plan: text })
router.post('/', allow('companies.create', 'platform'), (req, res) => {
  const parsed = registration.safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)
  const data = parsed.data
  const plan = plans.get(data.plan)
  if (!plan?.active) return res.sendStatus(400)
  if (companies.list().some((c) => c.slug === data.slug)) return res.sendStatus(409)
  const regionalSettings = REGIONAL_PRESETS[data.country] as RegionalSettings
  const { language, currency, timezone } = regionalSettings
  const { phone, whatsapp, email, address } = data
  res
    .status(201)
    .json(
      companies.create({
        ...data,
        regionalSettings,
        language,
        currency,
        timezone,
        status: 'active',
        domain: null,
        subdomain: data.slug,
        adminUserId: null,
        subscriptionStatus: 'active',
        limits: plan.limits,
        settings: {
          theme: 'light',
          domain: null,
          logo: null,
          primaryColor: '',
          secondaryColor: '',
          contactInfo: { phone, whatsapp, email, address },
          featuredProducts: [],
          homepageSections: [],
        },
      }),
    )
})
router.get('/', allow('companies.view', 'both'), ({ user }, res) => {
  res.json(user.role === 'super_admin' ? companies.list() : [present(companies.get(user.companyId!)!, user)])
})
router.get(
  '/:id',
  (req, res, next) => {
    const gate =
      req.user.role === 'super_admin' || req.user.permissions.includes('companies.view')
        ? 'companies.view'
        : 'settings.view'
    allow(gate, 'both')(req, res, next)
  },
  ({ user, params }, res) => {
    if (user.role !== 'super_admin' && user.companyId !== params.id) return res.sendStatus(404)
    const row = scope(user).get(String(params.id))
    if (!row) return res.sendStatus(404)
    res.json(present(row, user))
  },
)
router.put('/:id', allow('companies.edit', 'both'), (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.companyId !== String(req.params.id))
    return res.sendStatus(404)
  const input = fields.partial().safeParse(req.body)
  if (!input.success || !Object.keys(input.data).length) return res.sendStatus(400)
  const row = scope(req.user).update(String(req.params.id), input.data)
  if (!row) return res.sendStatus(404)
  res.json(present(row, req.user))
})
router.patch('/:id/status', allow('companies.edit', 'platform'), (req, res) => {
  const input = z
    .object({ status: z.enum(['active', 'suspended', 'cancelled']) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  if (
    !req.user.permissions.includes(
      input.data.status === 'active' ? 'companies.reactivate' : 'companies.suspend',
    )
  )
    return res.sendStatus(403)
  const row = companies.update(String(req.params.id), input.data)
  if (!row) return res.sendStatus(404)
  if (row.status !== 'active') revokeCompany(row.id)
  res.json(row)
})
export default router
