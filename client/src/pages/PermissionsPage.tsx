import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'

const PermissionsPage: React.FC = () => {
  const { t } = useI18n()
  const [permissions, setPermissions] = useState<Array<{ key: string; label: string; module: string }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.permissions
      .list()
      .then((data) => {
        setPermissions(data)
        setLoading(false)
      })
      .catch(() => {
        setError(t('permissions.loadError'))
        setLoading(false)
      })
  }, [t])

  const modules = [...new Set(permissions.map((p) => p.module))]

  return (
    <div className="permissions-page">
      <div className="page-header">
        <h1>{t('permissions.title')}</h1>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading ? (
        <div className="loading">{t('common.loading')}</div>
      ) : (
        <div className="permissions-grid">
          {modules.map((module) => (
            <section key={module} className="permission-module">
              <h3>{module}</h3>
              <ul className="permission-list">
                {permissions
                  .filter((p) => p.module === module)
                  .map((p) => (
                    <li key={p.key}>
                      <label className="permission-item">
                        <input type="checkbox" disabled />
                        {p.label}
                      </label>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

export default PermissionsPage
