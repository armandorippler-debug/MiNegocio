import { Router } from 'express'
import { z } from 'zod'
import { resource, text } from './resource.ts'
import { allow, hasModule } from '../middleware/rbac.ts'
import { companies, tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import type { Product } from '../../../shared/types.ts'

const price = z.number().int().safe().nonnegative()
const blank = z.string().default('')
const variantSchema = z
  .object({
    id: text,
    productId: z.string().default(''),
    name: text,
    value: text,
    sku: z.string().default(''),
    barcode: z.string().nullable().default(null),
    price: price.default(0),
    stock: price.default(0),
    image: z.string().nullable().default(null),
  })
  .strict()

const translationsSchema = z
  .object({
    'pt-BR': z.object({ name: z.string().optional(), description: z.string().optional() }).optional(),
    es: z.object({ name: z.string().optional(), description: z.string().optional() }).optional(),
  })
  .optional()

const fields = z
  .object({
    name: text,
    brand: blank,
    model: blank,
    description: blank,
    sku: blank,
    unit: blank,
    categoryId: blank,
    subcategoryId: text.nullable().default(null),
    barcode: text.nullable().default(null),
    marketPrice: price.default(0),
    salePrice: z.optional(price),
    costPrice: z.optional(price),
    promoPrice: price.nullable().optional(),
    images: z.array(text).default([]),
    variants: z.array(variantSchema).default([]),
    attributes: z.record(z.string()).default({}),
    translations: translationsSchema,
  })
  .strict()

function productUsedInActiveOrder(db: ReturnType<typeof tenant>, productId: string) {
  return db.orders.list().some((o) => {
    if (o.status === 'cancelled') return false
    return o.items.some((it) => it.productId === productId)
  })
}

const baseRouter = resource<Product>((db) => db.products, {
  permissions: ['products.view', 'products.create', 'products.edit', 'products.delete'],
  create: fields.transform((data) => ({
    ...data,
    salePrice: data.salePrice ?? 0,
    costPrice: data.costPrice ?? 0,
    promoPrice: data.promoPrice ?? null,
    status: 'draft' as const,
    variants: data.variants ?? [],
    stock: 0,
  })),
  edit: fields
    .extend({
      stock: price,
      status: z.enum(['published', 'draft', 'archived']),
    })
    .partial(),
  validate: (db, user, data, current) => {
    if (!current) {
      const company = companies.get(user.companyId!)
      if (
        !company ||
        !hasModule(company.id, 'products') ||
        db.products.list().length >= company.limits.products
      )
        return false
    }
    return (
      [data.categoryId, data.subcategoryId].every((id) => !id || !!db.categories.get(id)) &&
      ((!current && !data.costPrice) ||
        data.costPrice === undefined ||
        user.permissions.includes('costPrice.view')) &&
      ((!current && !data.salePrice && !data.promoPrice) ||
        (data.salePrice === undefined && data.promoPrice === undefined) ||
        user.permissions.includes('salePrice.edit'))
    )
  },
  present: ({ costPrice, ...row }, user) =>
    user.permissions.includes('costPrice.view') ? { ...row, costPrice } : row,
  removable: (db, _user, row) => !productUsedInActiveOrder(db, row.id),
})

const router = Router()

router.post('/bulk-delete', allow('products.delete'), (req, res) => {
  const input = z
    .object({ ids: z.array(z.string().min(1)).min(1).max(200) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const deletedIds: string[] = []
  const blockedIds: string[] = []

  for (const id of [...new Set(input.data.ids)]) {
    const row = db.products.get(id)
    if (!row) continue
    if (productUsedInActiveOrder(db, id)) {
      blockedIds.push(id)
      continue
    }
    if (db.products.delete(id)) deletedIds.push(id)
  }

  if (deletedIds.length) {
    recordAudit(req.user.companyId!, req.user.id, 'product.bulk_deleted', 'Product', deletedIds[0], {
      deletedIds,
      blockedIds,
    })
  }
  res.json({ deletedIds, blockedIds })
})

router.use(baseRouter)
export default router
