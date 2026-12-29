import { Router } from 'express'
import { z } from 'zod'
import { allow } from '../middleware/rbac.ts'
import { tenant } from '../repositories/mockRepository.ts'
import { recordAudit } from './audit.ts'
import { resource, text } from './resource.ts'
import type { Category } from '../../../shared/types.ts'
const trName = z.object({ name: text }).strict()
const catImage = z
  .string()
  .trim()
  .max(1_500_000)
  .refine(
    (v) =>
      (/^https?:\/\//i.test(v) && v.length <= 500) ||
      /^data:image\/(?:png|jpeg|jpg|webp|svg\+xml|gif);base64,[A-Za-z0-9+/=]+$/i.test(v),
  )
  .nullable()
  .optional()
const fields = z
  .object({
    name: text,
    slug: text,
    parentId: text.nullable().default(null),
    image: catImage,
    active: z.boolean().default(true),
    translations: z
      .object({
        es: trName.optional(),
        'pt-BR': trName.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
const baseRouter = resource<Category>((db) => db.categories, {
  permissions: ['categories.view', 'categories.create', 'categories.edit', 'categories.delete'],
  create: fields,
  edit: fields.partial(),
  validate: (db, _, data, row) =>
    (!data.parentId || (data.parentId !== row?.id && !!db.categories.get(data.parentId))) &&
    (!data.slug || !db.categories.list().some((c) => c.slug === data.slug && c.id !== row?.id)),
  removable: (db, _user, row) =>
    !db.categories.list().some((c) => c.parentId === row.id) &&
    !db.products.list().some((p) => p.categoryId === row.id || p.subcategoryId === row.id),
})

const router = Router()

router.post('/bulk-delete', allow('categories.delete'), (req, res) => {
  const input = z
    .object({ ids: z.array(z.string().min(1)).min(1).max(200) })
    .strict()
    .safeParse(req.body)
  if (!input.success) return res.sendStatus(400)

  const db = tenant(req.user.companyId!)
  const uniqueIds = [...new Set(input.data.ids)]
  // Delete children before parents so selecting a parent + its subcategories works in one pass
  const ordered = uniqueIds.sort((a, b) => {
    const ca = db.categories.get(a)
    const cb = db.categories.get(b)
    return (cb?.parentId ? 1 : 0) - (ca?.parentId ? 1 : 0)
  })
  const deletedIds: string[] = []
  const blockedIds: string[] = []

  for (const id of ordered) {
    const row = db.categories.get(id)
    if (!row) continue
    const hasChildren = db.categories.list().some((c) => c.parentId === id)
    const hasProducts = db.products
      .list()
      .some((p) => p.categoryId === id || p.subcategoryId === id)
    if (hasChildren || hasProducts) {
      blockedIds.push(id)
      continue
    }
    if (db.categories.delete(id)) deletedIds.push(id)
  }

  if (deletedIds.length) {
    recordAudit(
      req.user.companyId!,
      req.user.id,
      'category.bulk_deleted',
      'Category',
      deletedIds[0],
      { deletedIds, blockedIds },
    )
  }
  res.json({ deletedIds, blockedIds })
})

router.use(baseRouter)
export default router
