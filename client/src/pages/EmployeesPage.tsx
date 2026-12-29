import { useEffect, useRef, useState } from 'react'
import { Plus, UserCheck } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable } from '../components/ui/System'
import type { Employee, Language, Role, User } from '../../../shared/types'

function EmployeeDetails({
  employee,
  userRecord,
  roles,
  canEdit,
  canToggle,
  canConfigureRoles,
  onUpdated,
  onDeleted,
}: {
  employee: Employee
  userRecord?: User
  roles: Role[]
  canEdit: boolean
  canToggle: boolean
  canConfigureRoles: boolean
  onUpdated: (emp: Employee) => void
  onDeleted: (id: string) => void
}) {
  const { t } = useI18n()
  const [roleIds, setRoleIds] = useState<string[]>(employee.roleIds)
  const [language, setLanguage] = useState<Language>(employee.language)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const sameRoles =
    roleIds.length === employee.roleIds.length &&
    roleIds.every((id) => employee.roleIds.includes(id))
  const isDirty = language !== employee.language || (canConfigureRoles && !sameRoles)

  function toggleRole(id: string) {
    setSaved(false)
    setRoleIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await api.employees.update(employee.id, {
        language,
        ...(canConfigureRoles ? { roleIds } : {}),
      })
      onUpdated(updated)
      setSaved(true)
    } catch {
      setError(t('employees.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function setStatus(status: Employee['status']) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.employees.setStatus(employee.id, status)
      onUpdated(updated)
    } catch {
      setError(t('employees.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.employees.delete(employee.id)
      onDeleted(employee.id)
    } catch {
      setError(t('employees.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <div className="ds-page-head">
        <h3>{userRecord?.name ?? employee.userId}</h3>
        <Badge status={employee.status} />
      </div>
      {userRecord && <p>{userRecord.email}</p>}

      {canEdit ? (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-field">
            <label htmlFor={`emp-lang-${employee.id}`}>{t('employees.language')}</label>
            <div>
              <select
                id={`emp-lang-${employee.id}`}
                value={language}
                onChange={(e) => setLanguage(e.target.value === 'es' ? 'es' : 'pt-BR')}
              >
                <option value="es">{t('landing.es')}</option>
                <option value="pt-BR">{t('landing.pt')}</option>
              </select>
            </div>
          </div>

          {canConfigureRoles && roles.length > 0 && (
            <>
              <h4>{t('employees.roles')}</h4>
              <ul className="permission-list" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                {roles.map((r) => (
                  <li key={r.id}>
                    <label className="permission-item">
                      <input
                        type="checkbox"
                        checked={roleIds.includes(r.id)}
                        onChange={() => toggleRole(r.id)}
                      />
                      <span>{r.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}

          {error && <p role="alert">{error}</p>}
          {saved && <p className="ds-note">{t('common.success')}</p>}

          <div className="ds-form-actions">
            {canToggle && (
              <>
                <Button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    void setStatus(employee.status === 'active' ? 'inactive' : 'active')
                  }
                >
                  {t(employee.status === 'active' ? 'employees.deactivate' : 'employees.activate')}
                </Button>
                <Button className="danger" disabled={busy} onClick={() => void remove()}>
                  {t('common.delete')}
                </Button>
              </>
            )}
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <p>
          {t('employees.roles')}:{' '}
          {employee.roleIds
            .map((id) => roles.find((r) => r.id === id)?.name ?? id)
            .join(', ') || '—'}
        </p>
      )}
    </div>
  )
}

export default function EmployeesPage() {
  const { user, hasPermission } = useAuth()
  const { t } = useI18n()
  const [rows, setRows] = useState<Employee[]>()
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = user?.role === 'company_admin' && hasPermission('users.create')
  const canEdit = user?.role === 'company_admin' && hasPermission('users.edit')
  const canToggle = user?.role === 'company_admin' && hasPermission('users.deactivate')
  const canConfigureRoles = hasPermission('permissions.configure')

  useEffect(() => {
    Promise.all([
      api.employees.list(),
      api.users.list().catch(() => [] as User[]),
      hasPermission('roles.view') ? api.roles.list().catch(() => [] as Role[]) : Promise.resolve([]),
    ])
      .then(([empList, userList, roleList]) => {
        setRows(empList)
        setUsers(userList)
        setRoles(roleList)
      })
      .catch(() => setFailed(true))
  }, [hasPermission])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  const assignableRoles = roles.filter((r) =>
    r.permissions.every((p) => user?.permissions.includes(p)),
  )
  const unlinkedUsers = users.filter(
    (u) => u.role === 'employee' && !rows?.some((e) => e.userId === u.id),
  )

  const userOf = (id: string) => users.find((u) => u.id === id)
  const roleNames = (ids: string[]) =>
    ids.map((id) => roles.find((r) => r.id === id)?.name ?? id).join(', ') || '—'

  function toggleNewRole(id: string) {
    setSelectedRoles((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]))
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    try {
      const created = await api.employees.create({
        userId: String(form.get('userId')),
        language: form.get('language') === 'es' ? 'es' : 'pt-BR',
        roleIds: canConfigureRoles ? selectedRoles : [],
      })
      setRows((prev) => (prev ? [created, ...prev] : [created]))
      setSelectedRoles([])
      setCreating(false)
    } catch {
      setCreateError(t('employees.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="users-page">
      <div className="ds-page-head">
        <h1>{t('employees.title')}</h1>
        {canCreate && unlinkedUsers.length > 0 && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('employees.create')}
          </Button>
        )}
      </div>

      {failed ? (
        <p role="alert">{t('employees.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            [
              'employees.name',
              (e) => (
                <strong className="ds-name">
                  <UserCheck size={17} />
                  {userOf(e.userId)?.name ?? e.userId}
                </strong>
              ),
            ],
            ['employees.email', (e) => userOf(e.userId)?.email ?? '—'],
            ['employees.roles', (e) => roleNames(e.roleIds)],
            ['employees.status', (e) => <Badge status={e.status} />],
          ]}
          details={(e) => (
            <EmployeeDetails
              key={e.id}
              employee={e}
              userRecord={userOf(e.userId)}
              roles={assignableRoles}
              canEdit={canEdit}
              canToggle={canToggle}
              canConfigureRoles={canConfigureRoles}
              onUpdated={(updated) =>
                setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
              }
              onDeleted={(id) => setRows((prev) => prev?.filter((item) => item.id !== id))}
            />
          )}
        />
      )}

      {canCreate && unlinkedUsers.length > 0 && (
        <dialog
          ref={dialogRef}
          className="ds-dialog"
          aria-label={t('employees.create')}
          onClose={() => setCreating(false)}
        >
          <h2>{t('employees.create')}</h2>
          <form className="ds-form" onSubmit={handleCreate}>
            <div className="ds-field">
              <label htmlFor="new-emp-user">{t('employees.selectUser')}</label>
              <div>
                <select id="new-emp-user" name="userId" defaultValue={unlinkedUsers[0]?.id}>
                  {unlinkedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="ds-field">
              <label htmlFor="new-emp-lang">{t('employees.language')}</label>
              <div>
                <select id="new-emp-lang" name="language" defaultValue="es">
                  <option value="es">{t('landing.es')}</option>
                  <option value="pt-BR">{t('landing.pt')}</option>
                </select>
              </div>
            </div>
            {canConfigureRoles && assignableRoles.length > 0 && (
              <>
                <h4>{t('employees.roles')}</h4>
                <ul className="permission-list" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                  {assignableRoles.map((r) => (
                    <li key={r.id}>
                      <label className="permission-item">
                        <input
                          type="checkbox"
                          checked={selectedRoles.includes(r.id)}
                          onChange={() => toggleNewRole(r.id)}
                        />
                        <span>{r.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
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
