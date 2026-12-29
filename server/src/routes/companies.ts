import { revokeCompany } from '../middleware/auth.ts'
import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { companies, plans, tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import { text } from './resource.ts'
import { REGIONAL_PRESETS } from '../../../shared/regional.ts'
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
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const imageUrl = z
  .string()
  .trim()
  .max(1_500_000)
  .refine(
    (v) =>
      (/^https?:\/\//i.test(v) && v.length <= 500) ||
      /^data:image\/(?:png|jpeg|jpg|webp|svg\+xml|gif);base64,[A-Za-z0-9+/=]+$/i.test(v),
  )
const logoUrl = imageUrl.nullable().optional()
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
const registration = fields.extend({
  country: z.enum(['BR', 'PY']),
  taxId: text,
  slug: text,
  plan: text,
  logo: logoUrl,
  logoWide: logoUrl,
  showStoreName: z.boolean().optional(),
})
router.post('/', allow('companies.create', 'platform'), (req, res) => {
  const parsed = registration.safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)
  const data = parsed.data
  const plan = plans.get(data.plan)
  if (!plan?.active) return res.sendStatus(400)
  if (companies.list().some((c) => c.slug === data.slug)) return res.sendStatus(409)
  const regionalSettings = REGIONAL_PRESETS[data.country] as RegionalSettings
  const { language, currency, timezone } = regionalSettings
  const { phone, whatsapp, email, address, logo, logoWide, showStoreName, ...companyData } = data
  const created = companies.create({
    ...companyData,
    phone,
    whatsapp,
    email,
    address,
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
      logo: logo ?? null,
      logoWide: logoWide ?? null,
      showStoreName: showStoreName ?? true,
      primaryColor: '',
      secondaryColor: '',
      contactInfo: { phone, whatsapp, email, address },
      featuredProducts: [],
      homepageSections: [],
    },
  })
  recordAudit(created.id, req.user.id, 'company.created', 'Company', created.id, {
    name: created.name,
    country: created.country,
  })
  res.status(201).json(created)
})
router.get('/', allow('companies.view', 'both'), ({ user }, res) => {
  res.json(user.role === 'super_admin' ? companies.list() : [present(companies.get(user.companyId!)!, user)])
})
router.get('/:id/branding', (req, res) => {
  if (!req.user) return res.sendStatus(401)
  if (req.user.role !== 'super_admin' && req.user.companyId !== String(req.params.id))
    return res.sendStatus(404)
  const row = companies.get(String(req.params.id))
  if (!row) return res.sendStatus(404)
  res.json({
    id: row.id,
    name: row.name,
    slug: row.slug,
    modules: row.limits.modules,
    settings: {
      panelLogo: row.settings.panelLogo ?? null,
      panelPrimaryColor: row.settings.panelPrimaryColor ?? null,
      panelHoverColor: row.settings.panelHoverColor ?? null,
      panelTextColor: row.settings.panelTextColor ?? null,
    },
  })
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
const companyUpdateSchema = fields
  .partial()
  .extend({
    taxId: text.optional(),
    logo: logoUrl,
    logoWide: logoUrl,
    panelLogo: logoUrl,
    panelPrimaryColor: hexColor.nullable().optional(),
    panelHoverColor: hexColor.nullable().optional(),
    panelTextColor: hexColor.nullable().optional(),
    showStoreName: z.boolean().optional(),
  })
  .strict()
router.put('/:id', allow('companies.edit', 'both'), (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.companyId !== String(req.params.id))
    return res.sendStatus(404)
  const input = companyUpdateSchema.safeParse(req.body)
  if (!input.success || !Object.keys(input.data).length) return res.sendStatus(400)
  const current = scope(req.user).get(String(req.params.id))
  if (!current) return res.sendStatus(404)
  const {
    logo,
    logoWide,
    panelLogo,
    panelPrimaryColor,
    panelHoverColor,
    panelTextColor,
    showStoreName,
    ...companyPatch
  } = input.data
  const hasLogoPatch =
    logo !== undefined ||
    logoWide !== undefined ||
    panelLogo !== undefined ||
    panelPrimaryColor !== undefined ||
    panelHoverColor !== undefined ||
    panelTextColor !== undefined ||
    showStoreName !== undefined
  const hasContactPatch =
    companyPatch.phone !== undefined ||
    companyPatch.whatsapp !== undefined ||
    companyPatch.email !== undefined ||
    companyPatch.address !== undefined
  const row = scope(req.user).update(String(req.params.id), {
    ...companyPatch,
    ...(hasLogoPatch || hasContactPatch
      ? {
          settings: {
            ...current.settings,
            ...(logo !== undefined ? { logo } : {}),
            ...(logoWide !== undefined ? { logoWide } : {}),
            ...(panelLogo !== undefined ? { panelLogo } : {}),
            ...(panelPrimaryColor !== undefined ? { panelPrimaryColor } : {}),
            ...(panelHoverColor !== undefined ? { panelHoverColor } : {}),
            ...(panelTextColor !== undefined ? { panelTextColor } : {}),
            ...(showStoreName !== undefined ? { showStoreName } : {}),
            ...(hasContactPatch
              ? {
                  contactInfo: {
                    ...current.settings.contactInfo,
                    ...(companyPatch.phone !== undefined ? { phone: companyPatch.phone } : {}),
                    ...(companyPatch.whatsapp !== undefined
                      ? { whatsapp: companyPatch.whatsapp }
                      : {}),
                    ...(companyPatch.email !== undefined ? { email: companyPatch.email } : {}),
                    ...(companyPatch.address !== undefined
                      ? { address: companyPatch.address }
                      : {}),
                  },
                }
              : {}),
          },
        }
      : {}),
  })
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
  recordAudit(row.id, req.user.id, 'company.status_changed', 'Company', row.id, {
    status: row.status,
  })
  res.json(row)
})
router.patch('/:id/modules', allow('subscription.manage', 'platform'), (req, res) => {
  const input = z.object({ modules: z.array(text) }).strict().safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const current = companies.get(String(req.params.id))
  if (!current) return res.sendStatus(404)
  const uniqueModules = [...new Set(input.data.modules)]
  const row = companies.update(current.id, {
    limits: { ...current.limits, modules: uniqueModules },
  })
  const sub = tenant(current.id).subscriptions.list()[0]
  if (sub) {
    tenant(current.id).subscriptions.update(sub.id, { modulesEnabled: uniqueModules })
  }
  recordAudit(current.id, req.user.id, 'company.modules_updated', 'Company', current.id, {
    modules: uniqueModules,
  })
  res.json(row)
})
const subdomainPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const domainPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/
router.patch('/:id/domain', allow('companies.edit', 'platform'), (req, res) => {
  const input = z
    .object({
      subdomain: z.string().trim().toLowerCase().regex(subdomainPattern),
      domain: z.string().trim().toLowerCase().regex(domainPattern).nullable(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const current = companies.get(String(req.params.id))
  if (!current) return res.sendStatus(404)
  const others = companies.list().filter((c) => c.id !== current.id)
  if (
    others.some(
      (c) =>
        c.subdomain === input.data.subdomain ||
        (input.data.domain !== null && c.domain === input.data.domain),
    )
  )
    return res.sendStatus(409)
  const row = companies.update(current.id, {
    subdomain: input.data.subdomain,
    domain: input.data.domain,
    settings: { ...current.settings, domain: input.data.domain },
  })
  recordAudit(current.id, req.user.id, 'company.domain_updated', 'Company', current.id, {
    subdomain: input.data.subdomain,
    domain: input.data.domain,
  })
  res.json(row)
})
const optionalText = z.string().trim().max(240).nullable().optional()
const heroSlideSchema = z
  .object({
    id: text,
    heroBgMode: z.enum(['gradient', 'solid', 'image']).optional(),
    heroImage: logoUrl,
    heroAlign: z.enum(['left', 'center', 'right']).optional(),
    heroScrim: z.enum(['light', 'medium', 'strong']).optional(),
    heroKicker: optionalText,
    heroTitle: optionalText,
    heroSubtitle: optionalText,
    heroCta: optionalText,
  })
  .strict()
const promoSlideSchema = z
  .object({
    id: text,
    promoProductId: text.nullable().optional(),
    promoImageMode: z.enum(['product', 'custom']).optional(),
    promoImage: logoUrl,
    promoBgColor: hexColor.nullable().optional(),
    promoTextColor: hexColor.nullable().optional(),
    promoUseGradient: z.boolean().optional(),
    promoKicker: optionalText,
    promoTitle: optionalText,
    promoSub: optionalText,
    promoCta: optionalText,
  })
  .strict()
router.patch('/:id/storefront', allow('companies.edit', 'both'), (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.companyId !== String(req.params.id))
    return res.sendStatus(404)
  const input = z
    .object({
      primaryColor: hexColor,
      secondaryColor: hexColor,
      homepageSections: z.array(text).max(10),
      featuredProducts: z.array(text).max(20).optional(),
      logo: logoUrl,
      logoWide: logoUrl,
      favicon: logoUrl,
      showStoreName: z.boolean().optional(),
      headerBgColor: hexColor.nullable().optional(),
      headerTextColor: hexColor.nullable().optional(),
      heroBanners: z.array(imageUrl).max(10).optional(),
      heroSlides: z.array(heroSlideSchema).max(10).optional(),
      heroAlign: z.enum(['left', 'center', 'right']).optional(),
      heroBgMode: z.enum(['gradient', 'solid', 'image']).optional(),
      heroScrim: z.enum(['light', 'medium', 'strong']).optional(),
      heroKicker: optionalText,
      heroTitle: optionalText,
      heroSubtitle: optionalText,
      heroCta: optionalText,
      promoBgColor: hexColor.nullable().optional(),
      promoTextColor: hexColor.nullable().optional(),
      promoUseGradient: z.boolean().optional(),
      promoKicker: optionalText,
      promoTitle: optionalText,
      promoSub: optionalText,
      promoCta: optionalText,
      promoImage: logoUrl,
      promoProductId: text.nullable().optional(),
      promoImageMode: z.enum(['product', 'custom']).optional(),
      promoSlides: z.array(promoSlideSchema).max(10).optional(),
      brandMode: z.enum(['multi', 'single']).optional(),
    })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const current = scope(req.user).get(String(req.params.id))
  if (!current) return res.sendStatus(404)
  const db = tenant(current.id)
  if (input.data.featuredProducts?.some((id) => !db.products.get(id))) return res.sendStatus(400)
  if (input.data.promoProductId && !db.products.get(input.data.promoProductId))
    return res.sendStatus(400)
  if (input.data.promoSlides?.some((s) => s.promoProductId && !db.products.get(s.promoProductId)))
    return res.sendStatus(400)
  const row = scope(req.user).update(current.id, {
    settings: {
      ...current.settings,
      primaryColor: input.data.primaryColor,
      secondaryColor: input.data.secondaryColor,
      homepageSections: input.data.homepageSections,
      ...(input.data.logo !== undefined ? { logo: input.data.logo } : {}),
      ...(input.data.logoWide !== undefined ? { logoWide: input.data.logoWide } : {}),
      ...(input.data.favicon !== undefined ? { favicon: input.data.favicon } : {}),
      ...(input.data.showStoreName !== undefined ? { showStoreName: input.data.showStoreName } : {}),
      ...(input.data.headerBgColor !== undefined ? { headerBgColor: input.data.headerBgColor } : {}),
      ...(input.data.headerTextColor !== undefined ? { headerTextColor: input.data.headerTextColor } : {}),
      ...(input.data.heroBanners !== undefined ? { heroBanners: input.data.heroBanners } : {}),
      ...(input.data.heroSlides !== undefined ? { heroSlides: input.data.heroSlides } : {}),
      ...(input.data.heroAlign !== undefined ? { heroAlign: input.data.heroAlign } : {}),
      ...(input.data.heroBgMode !== undefined ? { heroBgMode: input.data.heroBgMode } : {}),
      ...(input.data.heroScrim !== undefined ? { heroScrim: input.data.heroScrim } : {}),
      ...(input.data.heroKicker !== undefined ? { heroKicker: input.data.heroKicker } : {}),
      ...(input.data.heroTitle !== undefined ? { heroTitle: input.data.heroTitle } : {}),
      ...(input.data.heroSubtitle !== undefined ? { heroSubtitle: input.data.heroSubtitle } : {}),
      ...(input.data.heroCta !== undefined ? { heroCta: input.data.heroCta } : {}),
      ...(input.data.promoBgColor !== undefined ? { promoBgColor: input.data.promoBgColor } : {}),
      ...(input.data.promoTextColor !== undefined ? { promoTextColor: input.data.promoTextColor } : {}),
      ...(input.data.promoUseGradient !== undefined ? { promoUseGradient: input.data.promoUseGradient } : {}),
      ...(input.data.promoKicker !== undefined ? { promoKicker: input.data.promoKicker } : {}),
      ...(input.data.promoTitle !== undefined ? { promoTitle: input.data.promoTitle } : {}),
      ...(input.data.promoSub !== undefined ? { promoSub: input.data.promoSub } : {}),
      ...(input.data.promoCta !== undefined ? { promoCta: input.data.promoCta } : {}),
      ...(input.data.promoImage !== undefined ? { promoImage: input.data.promoImage } : {}),
      ...(input.data.promoProductId !== undefined
        ? { promoProductId: input.data.promoProductId }
        : {}),
      ...(input.data.promoImageMode !== undefined
        ? { promoImageMode: input.data.promoImageMode }
        : {}),
      ...(input.data.promoSlides !== undefined
        ? { promoSlides: input.data.promoSlides }
        : {}),
      ...(input.data.featuredProducts !== undefined
        ? { featuredProducts: input.data.featuredProducts }
        : {}),
      ...(input.data.brandMode !== undefined ? { brandMode: input.data.brandMode } : {}),
    },
  })
  res.json(present(row!, req.user))
})

const exchangeSchema = z
  .object({
    enabled: z.boolean(),
    showInStorefront: z.boolean(),
    secondaryCurrency: z.enum(['PYG', 'BRL', 'USD']),
    rates: z
      .object({
        brlToPyg: z.number().positive().max(1_000_000),
        usdToPyg: z.number().positive().max(1_000_000),
        usdToBrl: z.number().positive().max(1_000_000),
      })
      .strict(),
  })
  .strict()

router.patch('/:id/exchange', allow('companies.edit', 'both'), (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.companyId !== String(req.params.id))
    return res.sendStatus(404)
  const input = exchangeSchema.safeParse(req.body)
  if (!input.success) return res.sendStatus(400)
  const current = scope(req.user).get(String(req.params.id))
  if (!current) return res.sendStatus(404)
  if (input.data.secondaryCurrency === current.currency) return res.sendStatus(400)
  const row = scope(req.user).update(current.id, {
    settings: {
      ...current.settings,
      exchangeRates: input.data,
    },
  })
  recordAudit(current.id, req.user.id, 'company.exchange_updated', 'Company', current.id, {
    enabled: input.data.enabled,
    secondaryCurrency: input.data.secondaryCurrency,
  })
  res.json(present(row!, req.user))
})

export default router
