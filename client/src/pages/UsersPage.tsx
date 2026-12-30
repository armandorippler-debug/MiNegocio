import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Copy, Link2, Pencil, Plus, UserCheck, UserX, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable, Field } from '../components/ui/System'
import { PermissionPills } from '../components/permissions/PermissionPills'
import type { Language, Permission, Role, User } from '../../../shared/types'

interface PermissionItem {
  key: string
  label: string
  module: string
}

function PermissionChecklist({
  catalog,
  selected,
  disabled,
  onToggle,
}: {
  catalog: PermissionItem[]
  selected: string[]
  disabled?: boolean
  onToggle: (key: string) => void
}) {
  return (
    <PermissionPills
      available={catalog.map((c) => c.key as Permission)}
      selected={selected}
      disabled={disabled}
      onToggle={(p) => onToggle(p)}
    />
  )
}

function UserDetails({
  target,
  allUsers,
  roles,
  catalog,
  roleLabel,
  canEdit,
  canDeactivate,
  canConfigure,
  canDelete,
  onUpdated,
  onDeleted,
  onClose,
}: {
  target: User
  allUsers: User[]
  roles: Role[]
  catalog: PermissionItem[]
  roleLabel: string
  canEdit: boolean
  canDeactivate: boolean
  canConfigure: boolean
  canDelete: boolean
  onUpdated: (u: User) => void
  onDeleted: (id: string) => void
  onClose: () => void
}) {
  const { user: currentUser } = useAuth()
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(target.name)
  const [phone, setPhone] = useState(target.phone)
  const [language, setLanguage] = useState<Language>(target.language)
  const [roleIds, setRoleIds] = useState<string[]>(target.roleIds ?? [])
  const [perms, setPerms] = useState<string[]>(target.permissions ?? [])
  const [transferTo, setTransferTo] = useState('')
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const sameList = (a: string[], b: string[]) =>
    a.length === b.length && a.every((item) => b.includes(item))
  const isDirty =
    name !== target.name ||
    phone !== target.phone ||
    language !== target.language ||
    (canConfigure &&
      (!sameList(roleIds, target.roleIds ?? []) ||
        !sameList(perms, target.permissions ?? [])))

  const editable = target.role === 'employee'
  const availableCatalog = useMemo(
    () => catalog.filter((p) => currentUser?.permissions.includes(p.key as Permission)),
    [catalog, currentUser?.permissions],
  )
  const transferTargets = useMemo(
    () =>
      allUsers.filter(
        (u) => u.id !== target.id && u.status === 'active' && u.role !== 'buyer',
      ),
    [allUsers, target.id],
  )

  const initials = target.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('')

  function toggleRole(roleId: string) {
    const nextRoles = roleIds.includes(roleId)
      ? roleIds.filter((id) => id !== roleId)
      : [...roleIds, roleId]
    setRoleIds(nextRoles)
    const derived = [
      ...new Set(
        nextRoles.flatMap((id) => roles.find((r) => r.id === id)?.permissions ?? []),
      ),
    ].filter((p) => currentUser?.permissions.includes(p))
    setPerms(derived)
  }

  function togglePerm(key: string) {
    setPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !editable) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      let updated = await api.users.update(target.id, { name, phone, language })
      if (canConfigure) {
        updated = await api.users.setAccess(target.id, { roleIds, customPermissions: perms })
      }
      onUpdated(updated)
      setEditing(false)
      setNotice(t('common.success'))
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function toggleStatus() {
    if (busy || !editable || !canDeactivate) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const nextStatus = target.status === 'active' ? 'inactive' : 'active'
      const updated = await api.users.setStatus(target.id, nextStatus)
      onUpdated(updated)
      setNotice(t('common.success'))
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function generateInviteLink() {
    if (busy || !editable) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.users.inviteLink(target.id)
      const fullUrl = `${window.location.origin}${res.invitePath}`
      setInviteUrl(fullUrl)
      await navigator.clipboard.writeText(fullUrl).catch(() => {})
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleTransfer() {
    if (busy || !transferTo) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await api.users.transfer(target.id, transferTo)
      setNotice(t('users.transferDone'))
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy || !editable) return
    setBusy(true)
    setError(null)
    try {
      await api.users.delete(target.id)
      onDeleted(target.id)
      onClose()
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '9999px',
              background: 'var(--color-primary-soft)',
              color: 'var(--color-primary)',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: '1rem',
              flexShrink: 0,
            }}
          >
            {initials || 'U'}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>{target.name}</h3>
              <Badge status={target.status} />
            </div>
            <small style={{ color: 'var(--color-text-secondary)' }}>
              {roleLabel} · {target.email}
            </small>
          </div>
        </div>
        {canEdit && editable && !editing && (
          <Button className="secondary" onClick={() => setEditing(true)}>
            <Pencil size={15} />
            {t('users.editProfile')}
          </Button>
        )}
      </div>

      {!editing ? (
        <div className="ds-form" style={{ gap: '0.875rem' }}>
          <dl className="ds-kv">
            <div>
              <dt>{t('users.email')}</dt>
              <dd>{target.email}</dd>
            </div>
            <div>
              <dt>{t('users.phone')}</dt>
              <dd>{target.phone || '—'}</dd>
            </div>
            <div>
              <dt>{t('users.role')}</dt>
              <dd>{roleLabel}</dd>
            </div>
            <div>
              <dt>{t('users.language')}</dt>
              <dd>{target.language === 'pt-BR' ? t('landing.pt') : t('landing.es')}</dd>
            </div>
          </dl>

          {target.permissions.length > 0 && (
            <details
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: '10px',
                padding: '0.625rem 0.75rem',
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 650, fontSize: 'var(--text-sm)' }}>
                {t('users.permissionsSummary')} ({target.permissions.length})
              </summary>
              <div style={{ marginTop: '0.625rem' }}>
                <PermissionPills
                  available={target.permissions}
                  selected={target.permissions}
                  disabled
                />
              </div>
            </details>
          )}

          {inviteUrl && (
            <div
              className="ds-note"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}
            >
              <span style={{ wordBreak: 'break-all', flex: 1 }}>{inviteUrl}</span>
              {copied && <Check size={16} />}
            </div>
          )}

          {editable && transferTargets.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div className="ds-field" style={{ flex: '1 1 220px' }}>
                <label htmlFor={`u-tr-${target.id}`}>{t('users.transferTitle')}</label>
                <div>
                  <select
                    id={`u-tr-${target.id}`}
                    value={transferTo}
                    onChange={(e) => setTransferTo(e.target.value)}
                  >
                    <option value="">—</option>
                    {transferTargets.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Button
                className="secondary"
                disabled={busy || !transferTo}
                onClick={() => void handleTransfer()}
              >
                {t('users.transferButton')}
              </Button>
            </div>
          )}

          {error && <p role="alert">{error}</p>}
          {notice && <p className="ds-note">{notice}</p>}

          {editable && (
            <div className="ds-form-actions" style={{ flexWrap: 'wrap' }}>
              <Button className="secondary" disabled={busy} onClick={() => void generateInviteLink()}>
                <Link2 size={15} />
                {t('users.copyInvite')}
              </Button>
              {canDeactivate && (
                <Button className="secondary" disabled={busy} onClick={() => void toggleStatus()}>
                  {target.status === 'active' ? <UserX size={15} /> : <UserCheck size={15} />}
                  {target.status === 'active' ? t('users.deactivate') : t('users.reactivate')}
                </Button>
              )}
              {canDelete && (
                <Button className="danger" disabled={busy} onClick={() => void remove()}>
                  {t('common.delete')}
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-form-grid">
            <Field
              id={`u-name-${target.id}`}
              label={t('users.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Field
              id={`u-phone-${target.id}`}
              label={t('users.phone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <div className="ds-field">
              <label htmlFor={`u-lang-${target.id}`}>{t('users.language')}</label>
              <div>
                <select
                  id={`u-lang-${target.id}`}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value === 'es' ? 'es' : 'pt-BR')}
                >
                  <option value="es">{t('landing.es')}</option>
                  <option value="pt-BR">{t('landing.pt')}</option>
                </select>
              </div>
            </div>
          </div>

          {canConfigure && (
            <div className="ds-form" style={{ gap: '0.625rem' }}>
              <strong style={{ fontSize: 'var(--text-sm)' }}>{t('users.role')}</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                {roles.map((r) => (
                  <label key={r.id} className="permission-item">
                    <input
                      type="checkbox"
                      checked={roleIds.includes(r.id)}
                      onChange={() => toggleRole(r.id)}
                    />
                    <span>{r.name}</span>
                  </label>
                ))}
              </div>

              <details
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: '10px',
                  padding: '0.625rem 0.75rem',
                }}
              >
                <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                  {t('users.customPermsOptional')} ({perms.length})
                </summary>
                <div style={{ marginTop: '0.625rem' }}>
                  <PermissionChecklist
                    catalog={availableCatalog}
                    selected={perms}
                    onToggle={togglePerm}
                  />
                </div>
              </details>
            </div>
          )}

          {error && <p role="alert">{error}</p>}

          <div className="ds-form-actions">
            <Button className="quiet" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export default function UsersPage() {
  const { user: currentUser, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<User[]>()
  const [profileId, setProfileId] = useState<string | null>(null)
  const profile = rows?.find(u => u.id === profileId)
  const [roles, setRoles] = useState<Role[]>([])
  const [catalog, setCatalog] = useState<PermissionItem[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [failed, setFailed] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null)
  const [copiedInvite, setCopiedInvite] = useState(false)

  const [invRoleIds, setInvRoleIds] = useState<string[]>([])
  const [invPerms, setInvPerms] = useState<string[]>([])

  const inviteDialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = hasPermission('users.create')
  const canEdit = hasPermission('users.edit')
  const canDeactivate = hasPermission('users.deactivate')
  const canConfigure = hasPermission('permissions.configure')
  const canDelete = canDeactivate

  useEffect(() => {
    Promise.all([
      api.users.list(),
      hasPermission('roles.view') ? api.roles.list().catch(() => [] as Role[]) : Promise.resolve([]),
      hasPermission('permissions.view')
        ? api.permissions.list().catch(() => [] as PermissionItem[])
        : Promise.resolve([]),
    ])
      .then(([uList, rList, pList]) => {
        setRows(uList)
        setRoles(rList)
        setCatalog(pList)
      })
      .catch(() => setFailed(true))
  }, [hasPermission])

  useEffect(() => {
    if (inviting) inviteDialogRef.current?.showModal()
    else inviteDialogRef.current?.close()
  }, [inviting])

  const filteredRows = useMemo(() => {
    if (!rows) return undefined
    if (statusFilter === 'all') return rows
    return rows.filter((u) => u.status === statusFilter)
  }, [rows, statusFilter])

  const availableCatalog = useMemo(
    () => catalog.filter((p) => currentUser?.permissions.includes(p.key as Permission)),
    [catalog, currentUser?.permissions],
  )

  function toggleInvRole(roleId: string) {
    const nextRoles = invRoleIds.includes(roleId)
      ? invRoleIds.filter((id) => id !== roleId)
      : [...invRoleIds, roleId]
    setInvRoleIds(nextRoles)
    const derived = [
      ...new Set(
        nextRoles.flatMap((id) => roles.find((r) => r.id === id)?.permissions ?? []),
      ),
    ].filter((p) => currentUser?.permissions.includes(p))
    setInvPerms(derived)
  }

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setInviteError(null)
    const form = new FormData(e.currentTarget)
    try {
      const res = await api.users.invite({
        name: String(form.get('name')),
        email: String(form.get('email')),
        phone: String(form.get('phone') ?? ''),
        language: form.get('language') === 'pt-BR' ? 'pt-BR' : 'es',
        roleIds: invRoleIds,
        ...(canConfigure ? { customPermissions: invPerms } : {}),
      })
      setRows((prev) => (prev ? [res.user, ...prev] : [res.user]))
      const fullUrl = `${window.location.origin}${res.invitePath}`
      setCreatedInviteUrl(fullUrl)
      e.currentTarget.reset()
      setInvRoleIds([])
      setInvPerms([])
    } catch {
      setInviteError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  const roleLabelsFor = (u: User) => {
    if (u.role !== 'employee') return t('roles.' + u.role)
    const names = (u.roleIds ?? [])
      .map((id) => roles.find((r) => r.id === id)?.name)
      .filter(Boolean)
    return names.length ? names.join(', ') : t('roles.employee')
  }

  return (
    <section className="users-page mn-users">
      <style>{`
.mn-users .mn-invite-short{display:none}
@media(max-width:640px){
.mn-users .mn-user-profile{min-width:0;max-width:100%;overflow-wrap:anywhere}
.mn-users .mn-user-profile>.ds-page-head{display:flex;justify-content:flex-start;gap:.5rem;align-items:center;margin-bottom:1rem}
.mn-users .mn-user-profile h1{font-size:1.15rem;margin:0}
.mn-users .mn-profile-back{display:grid;place-items:center;width:36px;height:36px;min-height:36px;padding:0;flex:0 0 36px;background:transparent;border:0;box-shadow:none;color:var(--color-text)}
.mn-users .mn-user-profile .ds-form,.mn-users .mn-user-profile .ds-field,.mn-users .mn-user-profile .ds-kv dd{min-width:0;max-width:100%}
.mn-users .mn-user-profile .ds-form-grid{grid-template-columns:minmax(0,1fr)!important}
.mn-users .mn-user-profile input,.mn-users .mn-user-profile select{max-width:100%;min-width:0}

.mn-users{min-width:0;max-width:100%}
.mn-users>.ds-page-head{gap:.5rem;align-items:center}
.mn-users>.ds-page-head h1{font-size:1.25rem}
.mn-users .mn-invite{padding:.4rem .65rem;min-height:34px;font-size:.8rem;gap:.3rem;white-space:nowrap}
.mn-users .mn-invite-long{display:none}
.mn-users .mn-invite-short{display:inline}
.mn-users>.sf-editor-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:.5rem;margin-bottom:.65rem!important}
.mn-users>.sf-editor-tabs button{flex:0 0 auto;white-space:nowrap;font-size:.78rem;padding:.45rem .2rem;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--color-text-secondary);box-shadow:none}
.mn-users>.sf-editor-tabs button[aria-selected=true]{border-bottom-color:var(--color-primary);color:var(--color-text);background:transparent}
.mn-users .ds-table,.mn-users .ds-scroll{min-width:0;max-width:100%;overflow:visible}
.mn-users .ds-table,.mn-users .ds-table .ds-scroll,.mn-users .ds-table .ds-scroll table,.mn-users .ds-table .ds-scroll tbody{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:0!important}
.mn-users .ds-table .ds-scroll tr{box-shadow:none!important}
.mn-users .ds-table .ds-scroll table,.mn-users .ds-table .ds-scroll tbody{display:block;width:100%;min-width:0}
.mn-users .ds-table .ds-scroll thead{display:none}
.mn-users .ds-table .ds-scroll tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.2rem .6rem;padding:.65rem;border:1px solid var(--color-border);border-radius:10px;margin-bottom:.45rem;background:var(--color-surface)}
.mn-users .ds-table .ds-scroll td{display:block;padding:0!important;border:0!important;min-width:0;overflow-wrap:anywhere;font-size:.8rem;text-align:left}
.mn-users .ds-table .ds-scroll td:nth-child(1){grid-column:1;grid-row:1;font-weight:700;font-size:.9rem}
.mn-users .ds-table .ds-scroll td:nth-child(2){grid-column:1;grid-row:2;color:var(--color-text-secondary)}
.mn-users .ds-table .ds-scroll td:nth-child(3){grid-column:1;grid-row:3}
.mn-users .ds-table .ds-scroll td:nth-child(4){grid-column:2;grid-row:1;justify-self:end}
.mn-users .ds-table .ds-scroll td:nth-child(5){grid-column:2;grid-row:2/span 2;align-self:center;justify-self:end}
.mn-users .ds-table .ds-scroll td:nth-child(5) button{min-height:32px;padding:.3rem .55rem;font-size:.8rem}
}
`}</style>
      {profile ? (
        <div className="mn-user-profile">
          <div className="ds-page-head">
            <button type="button" className="ds-icon mn-profile-back" aria-label={language === 'es' ? 'Volver' : 'Voltar'} onClick={() => setProfileId(null)}><ArrowLeft size={20}/></button>
            <h1>{language === 'es' ? 'Perfil del usuario' : 'Perfil do usuário'}</h1>
          </div>
          <UserDetails key={profile.id} target={profile} allUsers={rows ?? []} roles={roles} catalog={catalog}
            roleLabel={roleLabelsFor(profile)} canEdit={canEdit} canDeactivate={canDeactivate}
            canConfigure={canConfigure} canDelete={canDelete}
            onUpdated={updated => setRows(prev => prev?.map(u => u.id === updated.id ? updated : u))}
            onDeleted={id => setRows(prev => prev?.filter(u => u.id !== id))}
            onClose={() => setProfileId(null)} />
        </div>
      ) : <>
      <div className="ds-page-head">
        <h1>{t('users.title')}</h1>
        {canCreate && (
          <Button
            className="mn-invite"
            onClick={() => {
              setCreatedInviteUrl(null)
              setInviting(true)
            }}
          >
            <Plus size={17} />
            <span className="mn-invite-long">{t('users.invite')}</span>
            <span className="mn-invite-short">{language === 'es' ? 'Invitar' : 'Convidar'}</span>
          </Button>
        )}
      </div>

      <div className="sf-editor-tabs" style={{ marginBottom: '0.75rem' }}>
        {(
          [
            ['all', 'users.filterAll'],
            ['active', 'users.filterActive'],
            ['inactive', 'users.filterInactive'],
          ] as const
        ).map(([key, labelKey]) => (
          <button
            key={key}
            type="button"
            aria-selected={statusFilter === key}
            onClick={() => setStatusFilter(key)}
          >
            {t(labelKey)}
          </button>
        ))}
      </div>

      {failed ? (
        <p role="alert">{t('users.loadError')}</p>
      ) : !filteredRows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={filteredRows}
          onView={window.matchMedia('(max-width:640px)').matches ? u => setProfileId(u.id) : undefined}
          columns={[
            ['users.name', (u) => u.name],
            ['users.email', (u) => u.email],
            ['users.role', (u) => roleLabelsFor(u)],
            ['users.status', (u) => <Badge status={u.status} />],
          ]}
          details={(u, close) => (
            <UserDetails
              key={u.id}
              target={u}
              allUsers={rows ?? []}
              roles={roles}
              catalog={catalog}
              roleLabel={roleLabelsFor(u)}
              canEdit={canEdit}
              canDeactivate={canDeactivate}
              canConfigure={canConfigure}
              canDelete={canDelete}
              onUpdated={(updated) =>
                setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
              }
              onDeleted={(id) => setRows((prev) => prev?.filter((item) => item.id !== id))}
              onClose={close}
            />
          )}
        />
      )}

      </>}
      {canCreate && (
        <dialog
          ref={inviteDialogRef}
          className="ds-dialog"
          aria-label={t('users.invite')}
          onClose={() => setInviting(false)}
        >
          <div className="ds-dialog-head">
            <h2>{t('users.invite')}</h2>
            <button
              type="button"
              className="ds-icon"
              aria-label={t('common.close')}
              onClick={() => setInviting(false)}
            >
              <X size={18} />
            </button>
          </div>
          {createdInviteUrl ? (
            <div className="ds-form">
              <p>{t('users.inviteReady')}</p>
              <div className="ds-note" style={{ wordBreak: 'break-all' }}>
                {createdInviteUrl}
              </div>
              <div className="ds-form-actions">
                <Button
                  className="secondary"
                  onClick={() => {
                    void navigator.clipboard.writeText(createdInviteUrl)
                    setCopiedInvite(true)
                    setTimeout(() => setCopiedInvite(false), 3000)
                  }}
                >
                  {copiedInvite ? <Check size={16} /> : <Copy size={16} />}
                  {t(copiedInvite ? 'users.inviteCopied' : 'users.copyInvite')}
                </Button>
                <Button onClick={() => setInviting(false)}>{t('common.close')}</Button>
              </div>
            </div>
          ) : (
            <form className="ds-form" onSubmit={handleInvite}>
              <div className="ds-form-grid">
                <Field id="new-u-name" name="name" label={t('users.name')} required />
                <Field id="new-u-email" name="email" type="email" label={t('users.email')} required />
                <Field id="new-u-phone" name="phone" label={t('users.phone')} />
                <div className="ds-field">
                  <label htmlFor="new-u-lang">{t('users.language')}</label>
                  <div>
                    <select id="new-u-lang" name="language" defaultValue="es">
                      <option value="es">{t('landing.es')}</option>
                      <option value="pt-BR">{t('landing.pt')}</option>
                    </select>
                  </div>
                </div>
              </div>
              {canConfigure && (
                <div className="ds-form" style={{ gap: '0.625rem' }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>{t('users.role')}</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                    {roles.map((r) => (
                      <label key={r.id} className="permission-item">
                        <input
                          type="checkbox"
                          checked={invRoleIds.includes(r.id)}
                          onChange={() => toggleInvRole(r.id)}
                        />
                        <span>{r.name}</span>
                      </label>
                    ))}
                  </div>
                  <details
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: '10px',
                      padding: '0.625rem 0.75rem',
                    }}
                  >
                    <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                      {t('users.customPermsOptional')} ({invPerms.length})
                    </summary>
                    <div style={{ marginTop: '0.625rem' }}>
                      <PermissionChecklist
                        catalog={availableCatalog}
                        selected={invPerms}
                        onToggle={(k) =>
                          setInvPerms((prev) =>
                            prev.includes(k) ? prev.filter((p) => p !== k) : [...prev, k],
                          )
                        }
                      />
                    </div>
                  </details>
                </div>
              )}
              {inviteError && <p role="alert">{inviteError}</p>}
              <div className="ds-form-actions">
                <Button className="quiet" onClick={() => setInviting(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={busy}>
                  {t(busy ? 'common.loading' : 'users.invite')}
                </Button>
              </div>
            </form>
          )}
        </dialog>
      )}
    </section>
  )
}
