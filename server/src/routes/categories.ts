import { z } from 'zod'
import { resource, text } from './resource.ts'
import type { Category } from '../../../shared/types.ts'
const fields = z.object({ name: text, slug: text, parentId: text.nullable().default(null) }).strict()
export default resource<Category>((db) => db.categories, {
  permissions: ['categories.view', 'categories.create', 'categories.edit', 'categories.delete'],
  create: fields,
  edit: fields.partial(),
  validate: (db, _, data, row) =>
    !data.parentId || (data.parentId !== row?.id && !!db.categories.get(data.parentId)),
})
