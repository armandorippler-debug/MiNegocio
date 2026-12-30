import { Router } from 'express'
import { z } from 'zod'
import { allow, hasModule } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { text } from './resource.ts'
import {
  extractImagesFromProductPage,
  storeDataUrlImage,
  validateAndMaybeStoreImage,
  type ResolvedImage,
} from '../services/mediaExtractor.ts'
import {
  createAiProvider,
  getCompanyRateLimitStatus,
} from '../services/aiSearch/nvidiaProvider.ts'
import { SearxngSearchProvider } from '../services/aiSearch/searxngProvider.ts'
import { defaultAiSearchOrchestrator } from '../services/aiSearch/searchOrchestrator.ts'

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https?:\/\//i.test(v))

const imageSourceSchema = z
  .object({
    url: imageUrl,
    originalUrl: z.string().trim().max(500).optional(),
    source: z.string().trim().max(60).optional(),
  })
  .strict()

const translationFields = z
  .object({
    name: z.string().trim().max(255).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .strict()

const rowSchema = z
  .object({
    name: text,
    brand: z.string().trim().max(120).default(''),
    model: z.string().trim().max(120).default(''),
    description: z.string().trim().max(2000).default(''),
    sku: z.string().trim().max(80).default(''),
    categoryId: z.string().trim().max(120).optional().default(''),
    subcategoryId: z.string().trim().max(120).nullable().optional().default(null),
    productUrl: imageUrl.nullable().optional(),
    salePrice: z.number().int().safe().nonnegative().default(0),
    stock: z.number().int().safe().nonnegative().default(0),
    images: z.array(imageUrl).max(10).default([]),
    imageSources: z.array(imageSourceSchema).max(10).optional(),
    translations: z
      .object({
        es: translationFields.optional(),
        'pt-BR': translationFields.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

const router = Router()

router.post('/resolve-images', allow('products.create'), async (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }

  const parsed = z
    .object({
      productUrl: imageUrl.nullable().optional(),
      imageUrls: z.array(imageUrl).max(10).default([]),
      storeLocally: z.boolean().default(false),
      forceExtract: z.boolean().default(false),
    })
    .strict()
    .safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  const baseUrl = `${req.protocol}://${req.get('host')}`
  const opts = {
    companyId: company.id,
    baseUrl,
    storeLocally: parsed.data.storeLocally,
  }

  const resolved: ResolvedImage[] = []
  if (!parsed.data.forceExtract && parsed.data.imageUrls.length > 0) {
    for (const url of parsed.data.imageUrls) {
      const img = await validateAndMaybeStoreImage(url, { ...opts, source: 'direct' })
      if (img) resolved.push(img)
    }
  }

  let blocked = false
  let reason: string | undefined
  if (resolved.length === 0 && parsed.data.productUrl) {
    const extracted = await extractImagesFromProductPage(parsed.data.productUrl, opts)
    resolved.push(...extracted.images)
    blocked = extracted.blocked
    reason = extracted.reason
  }

  res.json({ images: resolved, blocked, ...(reason ? { reason } : {}) })
})

router.post('/upload-image', allow('products.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }

  const parsed = z
    .object({
      dataUrl: z.string().min(20).max(5_000_000),
    })
    .strict()
    .safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  try {
    const baseUrl = `${req.protocol}://${req.get('host')}`
    const url = storeDataUrlImage(company.id, parsed.data.dataUrl, baseUrl)
    res.status(201).json({ url })
  } catch {
    res.sendStatus(400)
  }
})

router.post('/products', allow('products.create'), async (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }

  const parsed = z
    .object({
      items: z.array(rowSchema).min(1).max(100),
      publish: z.boolean().default(false),
      storeLocally: z.boolean().default(false),
    })
    .strict()
    .safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  const db = tenant(company.id)
  const existing = db.products.list()
  if (existing.length + parsed.data.items.length > company.limits.products) {
    return res.sendStatus(403)
  }

  const canSetPrice = req.user.permissions.includes('salePrice.edit')
  const companyCategories = db.categories.list()
  let imported = 0
  let skipped = 0

  for (const item of parsed.data.items) {
    if (item.sku && existing.some((p) => p.sku === item.sku)) {
      skipped += 1
      continue
    }
    let validCategoryId = ''
    let validSubcategoryId: string | null = null
    if (item.categoryId) {
      const cat = companyCategories.find((c) => c.id === item.categoryId)
      if (cat) {
        if (!cat.parentId) {
          validCategoryId = cat.id
        } else {
          validCategoryId = cat.parentId
          validSubcategoryId = cat.id
        }
      }
    }
    if (item.subcategoryId && validCategoryId) {
      const sub = companyCategories.find((c) => c.id === item.subcategoryId)
      if (sub && sub.parentId === validCategoryId) {
        validSubcategoryId = sub.id
      }
    }
    const baseUrl = `${req.protocol}://${req.get('host')}`
    let finalImages = item.images
    let finalSources = item.imageSources
    if (parsed.data.storeLocally && item.images.length > 0) {
      const storedUrls: string[] = []
      const sources: Array<{ url: string; originalUrl?: string; source?: string }> = []
      for (let i = 0; i < item.images.length; i++) {
        const rawImg = item.images[i]
        const prevMeta = item.imageSources?.[i]
        if (rawImg.startsWith(`${baseUrl}/uploads/`)) {
          storedUrls.push(rawImg)
          if (prevMeta) sources.push(prevMeta)
          continue
        }
        const saved = await validateAndMaybeStoreImage(rawImg, {
          companyId: company.id,
          baseUrl,
          storeLocally: true,
          source: (prevMeta?.source as ResolvedImage['source']) || 'direct',
        })
        if (saved) {
          storedUrls.push(saved.url)
          sources.push({
            url: saved.url,
            originalUrl: prevMeta?.originalUrl || saved.originalUrl,
            source: prevMeta?.source || saved.source,
          })
        } else {
          storedUrls.push(rawImg)
          if (prevMeta) sources.push(prevMeta)
        }
      }
      finalImages = storedUrls
      if (sources.length) finalSources = sources
    }

    const created = db.products.create({
      name: item.name,
      brand: item.brand,
      model: item.model,
      description: item.description,
      categoryId: validCategoryId,
      subcategoryId: validSubcategoryId,
      sku: item.sku,
      barcode: null,
      costPrice: 0,
      marketPrice: canSetPrice ? item.salePrice : 0,
      salePrice: canSetPrice ? item.salePrice : 0,
      promoPrice: null,
      stock: item.stock,
      unit: 'un',
      status: parsed.data.publish ? 'published' : 'draft',
      images: finalImages,
      ...(item.productUrl ? { productUrl: item.productUrl } : {}),
      ...(finalSources?.length ? { imageSources: finalSources } : {}),
      variants: [],
      attributes: {},
      ...(item.translations ? { translations: item.translations } : {}),
    })
    existing.push(created)
    imported += 1
  }

  res.status(201).json({ imported, skipped })
})

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const categoryRowSchema = z
  .object({
    tempId: z.string().trim().max(80).optional(),
    parentTempId: z.string().trim().max(80).nullable().optional(),
    name: z.string().trim().max(255).optional(),
    namePt: z.string().trim().max(255).optional(),
    nameEs: z.string().trim().max(255).optional(),
    level: z.number().int().min(1).max(5).optional(),
    slug: z.string().trim().max(120).optional(),
    parentName: z.string().trim().max(120).optional(),
  })
  .strict()

router.post('/categories', allow('categories.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company) return res.sendStatus(403)

  const parsed = z
    .object({
      items: z.array(categoryRowSchema).min(1).max(300),
    })
    .strict()
    .safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  const db = tenant(company.id)
  const existing = db.categories.list()
  const created: ReturnType<typeof db.categories.create>[] = []
  const existingItems: Array<{ name: string; slug: string }> = []
  const rejectedItems: Array<{ name: string; reason: string }> = []
  const tempIdMap = new Map<string, string>()

  const normalized = parsed.data.items.map((item, idx) => {
    const pt = (item.namePt || item.name || item.nameEs || '').trim()
    const es = (item.nameEs || item.name || item.namePt || '').trim()
    const level = item.level ?? (item.parentTempId || item.parentName ? 2 : 1)
    return {
      ...item,
      tempId: item.tempId || `row-${idx + 1}`,
      pt,
      es,
      level,
    }
  })

  // Process main categories (level 1 / no parent) first, then subcategories
  const ordered = [...normalized].sort((a, b) => a.level - b.level)

  for (const item of ordered) {
    const primaryName = item.es || item.pt
    if (!primaryName) {
      rejectedItems.push({ name: item.tempId, reason: 'missing_name' })
      continue
    }

    let parentId: string | null = null
    if (item.parentTempId) {
      const mapped = tempIdMap.get(item.parentTempId)
      if (!mapped) {
        rejectedItems.push({ name: primaryName, reason: 'missing_parent' })
        continue
      }
      parentId = mapped
    } else if (item.parentName) {
      const key = item.parentName.trim().toLowerCase()
      const parent = existing.find(
        (c) =>
          c.name.toLowerCase() === key ||
          c.slug.toLowerCase() === key ||
          c.translations?.['pt-BR']?.name.toLowerCase() === key ||
          c.translations?.es?.name.toLowerCase() === key,
      )
      if (!parent) {
        rejectedItems.push({ name: primaryName, reason: 'missing_parent' })
        continue
      }
      parentId = parent.id
    }

    const baseSlug = slugify(item.slug || primaryName)
    const cleanSlug = parentId && !item.slug ? `${slugify(existing.find((c) => c.id === parentId)?.slug || '')}-${baseSlug}`.replace(/^-+/, '') : baseSlug
    if (!cleanSlug) {
      rejectedItems.push({ name: primaryName, reason: 'invalid_slug' })
      continue
    }

    const duplicate = existing.find(
      (c) =>
        c.slug === cleanSlug ||
        (c.parentId === parentId &&
          (c.name.toLowerCase() === primaryName.toLowerCase() ||
            (item.pt && c.translations?.['pt-BR']?.name.toLowerCase() === item.pt.toLowerCase()) ||
            (item.es && c.translations?.es?.name.toLowerCase() === item.es.toLowerCase()))),
    )

    if (duplicate) {
      tempIdMap.set(item.tempId, duplicate.id)
      existingItems.push({ name: primaryName, slug: duplicate.slug })
      continue
    }

    const row = db.categories.create({
      name: primaryName,
      slug: cleanSlug,
      parentId,
      active: true,
      translations: {
        ...(item.pt ? { 'pt-BR': { name: item.pt } } : {}),
        ...(item.es ? { es: { name: item.es } } : {}),
      },
    })
    existing.push(row)
    created.push(row)
    tempIdMap.set(item.tempId, row.id)
  }

  res.status(201).json({
    imported: created.length,
    skipped: existingItems.length + rejectedItems.length,
    created,
    existingCount: existingItems.length,
    rejectedCount: rejectedItems.length,
    rejected: rejectedItems,
  })
})

const aiSearchStartSchema = z
  .object({
    query: z.string().trim().min(2).max(160),
    brand: z.string().trim().max(100).default(''),
    limit: z.number().int().min(1).max(20).default(5),
    maxPhotos: z.number().int().min(1).max(5).default(3),
    categoryId: z.string().trim().max(120).optional().default(''),
    subcategoryId: z.string().trim().max(120).nullable().optional().default(null),
    country: z.string().trim().min(2).max(4).default('PY'),
    currency: z.enum(['PYG', 'BRL', 'USD']).default('PYG'),
    preferredSites: z.array(z.string().trim().max(160)).max(8).default([]),
    searxngUrl: z
      .string()
      .trim()
      .max(250)
      .refine((v) => !v || /^https?:\/\//i.test(v))
      .optional(),
  })
  .strict()

router.get('/ai-search/status', allow('products.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }
  const provider = createAiProvider('nvidia')
  const search = new SearxngSearchProvider()
  res.json({
    configured: provider.isConfigured(),
    provider: provider.kind,
    model: provider.model,
    searxngUrl: search.getBaseUrl(),
    rateLimit: getCompanyRateLimitStatus(company.id),
  })
})

router.post('/ai-search/test-connection', allow('products.create'), async (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }
  const parsed = z
    .object({
      searxngUrl: z
        .string()
        .trim()
        .max(250)
        .refine((v) => !v || /^https?:\/\//i.test(v))
        .optional(),
    })
    .strict()
    .safeParse(req.body ?? {})
  if (!parsed.success) return res.sendStatus(400)

  const result = await defaultAiSearchOrchestrator.testConnections(parsed.data.searxngUrl)
  res.json(result)
})

router.post('/ai-search/start', allow('products.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }
  const parsed = aiSearchStartSchema.safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)

  const rate = getCompanyRateLimitStatus(company.id)
  if (rate.remaining <= 0) {
    return res.status(429).json({ errorCode: 'RATE_LIMIT_EXCEEDED' })
  }

  const db = tenant(company.id)
  const categories = db.categories
    .list()
    .filter((c) => c.active !== false)
    .map((c) => ({
      id: c.id,
      parentId: c.parentId ?? null,
      namePt: c.translations?.['pt-BR']?.name || c.name,
      nameEs: c.translations?.es?.name || c.name,
    }))

  const baseUrl = `${req.protocol}://${req.get('host')}`
  try {
    const { jobId } = defaultAiSearchOrchestrator.startSearch(
      {
        companyId: company.id,
        userId: req.user.id,
        ...parsed.data,
        categories,
      },
      baseUrl,
      () => db.products.list(),
    )
    res.status(202).json({ jobId })
  } catch (err) {
    const code = err instanceof Error ? err.message : 'START_FAILED'
    res.status(code === 'TOO_MANY_CONCURRENT_SEARCHES' ? 429 : 400).json({ errorCode: code })
  }
})

router.get('/ai-search/jobs/:jobId', allow('products.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }
  const job = defaultAiSearchOrchestrator.getJob(String(req.params.jobId), company.id)
  if (!job) return res.sendStatus(404)
  res.json(job)
})

router.post('/ai-search/jobs/:jobId/cancel', allow('products.create'), (req, res) => {
  const company = companies.get(req.user.companyId!)
  if (!company || !hasModule(company.id, 'import') || !hasModule(company.id, 'products')) {
    return res.sendStatus(403)
  }
  const cancelled = defaultAiSearchOrchestrator.cancelJob(String(req.params.jobId), company.id)
  if (!cancelled) return res.sendStatus(404)
  res.json({ cancelled: true })
})

export default router
