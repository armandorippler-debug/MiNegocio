import { Router } from 'express'
import { z } from 'zod'
import { tenant } from '../repositories/mockRepository.ts'
import type { Permission, User } from '../../../shared/types.ts'
import { allow } from '../middleware/rbac.ts'

export type DB = ReturnType<typeof tenant>
export const text = z.string().trim().min(1).max(255)
export const language = z.enum(['es', 'pt-BR'])
export const status = z.enum(['active', 'inactive'])
type Input<T> = Omit<T, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>
type Store<T> = {
  list: () => T[]
  get: (id: string) => T | undefined
  create: (data: Input<T>) => T
  update: (id: string, data: Partial<Input<T>>) => T | undefined
  delete: (id: string) => boolean
}
export function resource<T extends { id: string }>(
  select: (db: DB) => Store<T>,
  options: {
    permissions: [Permission, Permission, Permission, Permission?]
    create: z.ZodType<Input<T>, z.ZodTypeDef, unknown>
    edit: z.ZodType<Partial<Input<T>>, z.ZodTypeDef, unknown>
    prepare?: (data: Input<T>, user: User) => Input<T>
    validate?: (db: DB, user: User, data: Partial<Input<T>>, current?: T) => boolean
    removable?: (db: DB, user: User, current: T) => boolean
    visible?: (row: T, user: User) => boolean
    present?: (row: T, user: User) => unknown
  },
) {
  const router = Router()
  const [view, create, edit, remove] = options.permissions
  const show = (row: T, u: User) => (options.present ? options.present(row, u) : row)
  router.get('/', allow(view), (req, res) => {
    res.json(
      select(tenant(req.user.companyId!))
        .list()
        .filter((row) => !options.visible || options.visible(row, req.user))
        .map((x) => show(x, req.user)),
    )
  })
  router.get('/:id', allow(view), (req, res) => {
    const row = select(tenant(req.user.companyId!)).get(String(req.params.id))
    if (!row || (options.visible && !options.visible(row, req.user))) return res.sendStatus(404)
    res.json(show(row, req.user))
  })
  router.post('/', allow(create), (req, res) => {
    const db = tenant(req.user.companyId!)
    const result = options.create.safeParse(req.body)
    if (!result.success) return res.sendStatus(400)
    if (options.validate && !options.validate(db, req.user, result.data)) return res.sendStatus(403)
    res
      .status(201)
      .json(
        show(
          select(db).create(options.prepare ? options.prepare(result.data, req.user) : result.data),
          req.user,
        ),
      )
  })
  router.put('/:id', allow(edit), allow(view), (req, res) => {
    const db = tenant(req.user.companyId!),
      store = select(db)
    const current = store.get(String(req.params.id))
    if (!current || (options.visible && !options.visible(current, req.user))) return res.sendStatus(404)
    const result = options.edit.safeParse(req.body)
    if (!result.success || !Object.keys(result.data).length) return res.sendStatus(400)
    if (options.validate && !options.validate(db, req.user, result.data, current)) return res.sendStatus(403)
    res.json(show(store.update(current.id, result.data)!, req.user))
  })
  if (remove)
    router.delete('/:id', allow(remove), (req, res) => {
      const db = tenant(req.user.companyId!),
        store = select(db)
      const current = store.get(String(req.params.id))
      if (!current || (options.visible && !options.visible(current, req.user))) return res.sendStatus(404)
      if (options.removable && !options.removable(db, req.user, current)) return res.sendStatus(403)
      res.json({ deleted: store.delete(current.id) })
    })
  return router
}
