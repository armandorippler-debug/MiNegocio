import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import type { Role } from '../../../shared/types'

const RolesPage: React.FC = () => {
  const { t } = useI18n()
  const { hasPermission } = useAuth()
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.roles
      .list()
      .then((data) => {
        setRoles(data)
        setLoading(false)
      })
      .catch(() => {
        setError(t('roles.loadError'))
        setLoading(false)
      })
  }, [t])

  return (
    <div className="roles-page">
      <div className="page-header">
        <h1>{t('roles.title')}</h1>
        {hasPermission('roles.create') && (
          <button className="btn-primary" onClick={() => {}}>
            {t('roles.create')}
          </button>
        )}
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading ? (
        <div className="loading">{t('common.loading')}</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('roles.name')}</th>
              <th>{t('roles.description')}</th>
              <th>{t('roles.permissions')}</th>
              <th>{t('roles.system')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.id}>
                <td>{role.name}</td>
                <td>{role.description}</td>
                <td>{role.permissions.join(', ')}</td>
                <td>
                  <span className={`status-badge status-${role.isSystem ? 'active' : 'inactive'}`}>
                    {role.isSystem ? t('common.yes') : t('common.no')}
                  </span>
                </td>
                <td>
                  <button className="btn-secondary">{t('common.view')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default RolesPage
