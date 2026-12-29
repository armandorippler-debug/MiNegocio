import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'

const PermissionsPage: React.FC = () => {
  const { t } = useI18n()
  const [permissions, setPermissions] = useState<
    Array<{ key: string; label: string; module: string }>
  >([])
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
    <section className="permissions-page">
      <div className="ds-page-head">
        <h1>{t('permissions.title')}</h1>
      </div>

      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <div className="permissions-grid">
          {modules.map((module) => (
            <section key={module} className="card permission-module">
              <h3>{module}</h3>
              <ul className="permission-list">
                {permissions
                  .filter((p) => p.module === module)
                  .map((p) => (
                    <li key={p.key}>
                      <label className="permission-item">
                        <input type="checkbox" disabled />
                        <span>{t('rights.' + p.key.replaceAll('.', '_'))}</span>
                      </label>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

export default PermissionsPage
