import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Plus, X } from 'lucide-react'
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
  mobileProfile = false,
}: {
  role: Role
  mobileProfile?: boolean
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
            collapsible={mobileProfile}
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
          <PermissionPills collapsible={mobileProfile} available={role.permissions} selected={role.permissions} disabled />
        </>
      )}
    </div>
  )
}

export default function RolesPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [profileId, setProfileId] = useState<string | null>(null)
  const [rows, setRows] = useState<Role[]>()
  const profile = rows?.find(r => r.id === profileId)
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
    <section className="roles-page mn-roles">
      <style>{`
@media(max-width:640px){
.mn-role-profile{min-width:0;overflow-wrap:anywhere}
.mn-role-profile>.ds-page-head{display:flex;justify-content:flex-start;gap:.5rem;align-items:center;margin-bottom:1rem}
.mn-role-profile>.ds-page-head h1{font-size:1.15rem;margin:0}
.mn-role-back{display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;padding:0;border:0;background:transparent;color:var(--color-text)}
.mn-role-profile .ds-form-grid{grid-template-columns:minmax(0,1fr)!important}
.mn-role-profile .ds-perm-sections details{border:1px solid var(--color-border);border-radius:8px;padding:.65rem;margin-bottom:.5rem}
.mn-role-profile .ds-perm-sections summary{cursor:pointer;margin:0;display:flex;align-items:center;gap:.4rem;list-style:none}
.mn-role-profile .ds-perm-sections summary::-webkit-details-marker{display:none}
.mn-role-profile .ds-perm-sections summary::after{content:'';display:block;width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-left:auto;margin-right:3px;flex-shrink:0;transition:transform .15s ease}
.mn-role-profile .ds-perm-sections details[open]>summary::after{transform:rotate(225deg)}
.mn-role-profile .ds-perm-sections details[open] summary{margin-bottom:.6rem}
.mn-roles{min-width:0;max-width:100%}
.mn-roles>.ds-page-head{gap:.5rem;align-items:center}
.mn-roles>.ds-page-head h1{font-size:1.25rem}
.mn-roles .mn-create-role{padding:.4rem .65rem;min-height:34px;font-size:.8rem;gap:.3rem;white-space:nowrap}
.mn-roles .ds-table,.mn-roles .ds-table .ds-scroll,.mn-roles .ds-table .ds-scroll table,.mn-roles .ds-table .ds-scroll tbody{min-width:0;max-width:100%;overflow:visible;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:0!important}
.mn-roles .ds-table .ds-scroll table,.mn-roles .ds-table .ds-scroll tbody{display:block;width:100%}
.mn-roles .ds-table .ds-scroll thead{display:none}
.mn-roles .ds-table .ds-scroll tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .6rem;padding:.65rem;border:1px solid var(--color-border);border-radius:10px;margin-bottom:.45rem;background:var(--color-surface);box-shadow:none}
.mn-roles .ds-table .ds-scroll td{display:block;padding:0!important;border:0!important;min-width:0;overflow-wrap:anywhere;font-size:.8rem;text-align:left}
.mn-roles .ds-table .ds-scroll td:nth-child(1){grid-column:1;grid-row:1;font-weight:700;font-size:.9rem}
.mn-roles .ds-table .ds-scroll td:nth-child(2){grid-column:1;grid-row:2;color:var(--color-text-secondary)}
.mn-roles .ds-table .ds-scroll td:nth-child(3){grid-column:1;grid-row:3}
.mn-roles .ds-table .ds-scroll td:nth-child(3) .mn-role-count{display:inline}
.mn-roles .ds-table .ds-scroll td:nth-child(4){display:none}
.mn-roles .ds-table .ds-scroll td:nth-child(5){grid-column:2;grid-row:1/span 3;align-self:center;justify-self:end}
.mn-roles .ds-table .ds-scroll td:nth-child(5) button{min-height:32px;padding:.3rem .55rem;font-size:.8rem}
}
.mn-role-count{display:none}
@media(max-width:640px){.mn-roles .mn-role-count{display:inline}}
`}</style>
      {profile ? <div className="mn-role-profile">
        <div className="ds-page-head"><button type="button" className="ds-icon mn-role-back" aria-label={language === 'es' ? 'Volver' : 'Voltar'} onClick={() => setProfileId(null)}><ArrowLeft size={20}/></button><h1>{language === 'es' ? 'Perfil del rol' : 'Perfil da função'}</h1></div>
        <RoleDetails key={profile.id} role={profile} mobileProfile availablePermissions={availablePermissions} canEdit={canEdit} canDelete={canDelete}
          onUpdated={updated => setRows(prev => prev?.map(r => r.id === updated.id ? updated : r))}
          onDeleted={id => {setRows(prev => prev?.filter(r => r.id !== id));setProfileId(null)}} />
      </div> : <>
      <div className="ds-page-head">
        <h1>{t('roles.title')}</h1>
        {canCreate && (
          <Button className="mn-create-role" onClick={() => setCreating(true)}>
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
          onView={window.matchMedia('(max-width:640px)').matches ? r => setProfileId(r.id) : undefined}
          columns={[
            ['roles.name', (r) => <strong>{r.name}</strong>],
            ['roles.description', (r) => r.description],
            ['roles.permissions', (r) => <>{r.permissions.length}<span className="mn-role-count"> {t('roles.permissions').toLowerCase()}</span></>],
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

      </>}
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
