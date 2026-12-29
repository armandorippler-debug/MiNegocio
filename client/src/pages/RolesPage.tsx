import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, DataTable, Field } from '../components/ui/System'
import { PermissionPills } from '../components/permissions/PermissionPills'
import type { Permission, Role } from '../../../shared/types'

function RoleDetails({
  role,
  availablePermissions,
  canEdit,
  canDelete,
  onUpdated,
  onDeleted,
}: {
  role: Role
  availablePermissions: Permission[]
  canEdit: boolean
  canDelete: boolean
  onUpdated: (r: Role) => void
  onDeleted: (id: string) => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(role.name)
  const [description, setDescription] = useState(role.description)
  const [permissions, setPermissions] = useState<Permission[]>(role.permissions)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const samePerms = (a: string[], b: string[]) =>
    a.length === b.length && a.every((item) => b.includes(item))
  const isDirty =
    name !== role.name ||
    description !== role.description ||
    !samePerms(permissions, role.permissions)

  function togglePerm(p: Permission) {
    if (!canEdit) return
    setSaved(false)
    setPermissions((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !canEdit) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await api.roles.update(role.id, { name, description, permissions })
      onUpdated(updated)
      setSaved(true)
    } catch {
      setError(t('roles.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy || role.isSystem) return
    setBusy(true)
    setError(null)
    try {
      await api.roles.delete(role.id)
      onDeleted(role.id)
    } catch {
      setError(t('roles.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <div className="ds-page-head">
        <h3 style={{ margin: 0 }}>{role.name}</h3>
        <span className="ds-badge">
          {permissions.length} {t('roles.permissions').toLowerCase()}
        </span>
      </div>
      {canEdit ? (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-form-grid">
            <Field
              id={`r-name-${role.id}`}
              label={t('roles.name')}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setSaved(false)
              }}
              required
            />
            <Field
              id={`r-desc-${role.id}`}
              label={t('roles.description')}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                setSaved(false)
              }}
              required
            />
          </div>
          <h4 style={{ margin: 0 }}>{t('roles.permissions')}</h4>
          <PermissionPills
            available={availablePermissions}
            selected={permissions}
            onToggle={togglePerm}
          />
          {error && <p role="alert">{error}</p>}
          {saved && <p className="ds-note">{t('common.success')}</p>}
          <div className="ds-form-actions">
            {canDelete && !role.isSystem && (
              <Button className="danger" disabled={busy} onClick={() => void remove()}>
                {t('common.delete')}
              </Button>
            )}
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p>{role.description}</p>
          <h4 style={{ margin: 0 }}>{t('roles.permissions')}</h4>
          <PermissionPills available={role.permissions} selected={role.permissions} disabled />
        </>
      )}
    </div>
  )
}

export default function RolesPage() {
  const { user, hasPermission } = useAuth()
  const { t } = useI18n()
  const [rows, setRows] = useState<Role[]>()
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [selectedPerms, setSelectedPerms] = useState<Permission[]>([])
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = hasPermission('roles.create') && hasPermission('permissions.configure')
  const canEdit = hasPermission('roles.edit') && hasPermission('permissions.configure')
  const canDelete = hasPermission('roles.delete')
  const availablePermissions = user?.permissions ?? []

  useEffect(() => {
    api.roles
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  function toggleNewPerm(p: Permission) {
    setSelectedPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    try {
      const created = await api.roles.create({
        name: String(form.get('name')),
        description: String(form.get('description')),
        permissions: selectedPerms,
      })
      setRows((prev) => (prev ? [created, ...prev] : [created]))
      e.currentTarget.reset()
      setSelectedPerms([])
      setCreating(false)
    } catch {
      setCreateError(t('roles.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="roles-page">
      <div className="ds-page-head">
        <h1>{t('roles.title')}</h1>
        {canCreate && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('roles.create')}
          </Button>
        )}
      </div>

      {failed ? (
        <p role="alert">{t('roles.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            ['roles.name', (r) => <strong>{r.name}</strong>],
            ['roles.description', (r) => r.description],
            ['roles.permissions', (r) => r.permissions.length],
            ['roles.system', (r) => t(r.isSystem ? 'common.yes' : 'common.no')],
          ]}
          details={(r) => (
            <RoleDetails
              key={r.id}
              role={r}
              availablePermissions={availablePermissions}
              canEdit={canEdit}
              canDelete={canDelete}
              onUpdated={(updated) =>
                setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
              }
              onDeleted={(id) => setRows((prev) => prev?.filter((item) => item.id !== id))}
            />
          )}
        />
      )}

      {canCreate && (
        <dialog
          ref={dialogRef}
          className="ds-dialog"
          aria-label={t('roles.create')}
          onClose={() => setCreating(false)}
        >
          <div className="ds-dialog-head">
            <h2>{t('roles.create')}</h2>
            <button
              type="button"
              className="ds-icon"
              aria-label={t('common.close')}
              onClick={() => setCreating(false)}
            >
              <X size={18} />
            </button>
          </div>
          <form className="ds-form" onSubmit={handleCreate}>
            <div className="ds-form-grid">
              <Field id="new-r-name" name="name" label={t('roles.name')} required />
              <Field id="new-r-desc" name="description" label={t('roles.description')} required />
            </div>
            <h4 style={{ margin: 0 }}>{t('roles.permissions')}</h4>
            <PermissionPills
              available={availablePermissions}
              selected={selectedPerms}
              onToggle={toggleNewPerm}
            />
            {createError && <p role="alert">{createError}</p>}
            <div className="ds-form-actions">
              <Button className="quiet" onClick={() => setCreating(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(busy ? 'common.loading' : 'common.create')}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  )
}
