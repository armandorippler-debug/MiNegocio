import { z } from 'zod'
import { resource, text } from './resource.ts'
import type { Product } from '../../../shared/types.ts'
const price = z.number().int().safe().nonnegative()
const blank = z.string().default('')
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
    salePrice: price.optional(),
    costPrice: price.optional(),
    promoPrice: price.nullable().optional(),
    images: z.array(text).default([]),
    attributes: z.record(z.string()).default({}),
  })
  .strict()
export default resource<Product>((db) => db.products, {
  permissions: ['products.view', 'products.create', 'products.edit', 'products.delete'],
  create: fields.transform((data) => ({
    ...data,
    salePrice: data.salePrice ?? 0,
    costPrice: data.costPrice ?? 0,
    promoPrice: data.promoPrice ?? null,
    status: 'draft' as const,
    variants: [],
    stock: 0,
  })),
  edit: fields.partial(),
  validate: (db, user, data, current) =>
    [data.categoryId, data.subcategoryId].every((id) => !id || !!db.categories.get(id)) &&
    ((!current && !data.costPrice) ||
      data.costPrice === undefined ||
      user.permissions.includes('costPrice.view')) &&
    ((!current && !data.salePrice && !data.promoPrice) ||
      (data.salePrice === undefined && data.promoPrice === undefined) ||
      user.permissions.includes('salePrice.edit')),
  present: ({ costPrice, ...row }, user) =>
    user.permissions.includes('costPrice.view') ? { ...row, costPrice } : row,
})
