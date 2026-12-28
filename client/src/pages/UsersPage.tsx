import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import type { User } from '../../../shared/types'

const UsersPage: React.FC = () => {
  const { t } = useI18n()
  const { hasPermission } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.users
      .list()
      .then((data) => {
        setUsers(data)
        setLoading(false)
      })
      .catch(() => {
        setError(t('users.loadError'))
        setLoading(false)
      })
  }, [t])

  return (
    <div className="users-page">
      <div className="page-header">
        <h1>{t('users.title')}</h1>
        {hasPermission('users.create') && (
          <button className="btn-primary" onClick={() => {}}>
            {t('users.create')}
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
              <th>{t('users.name')}</th>
              <th>{t('users.email')}</th>
              <th>{t('users.role')}</th>
              <th>{t('users.status')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{user.role}</td>
                <td>
                  <span className={`status-badge status-${user.status}`}>
                    {user.status}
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

export default UsersPage
