import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import type { Company } from '../../../shared/types'

const CompaniesPage: React.FC = () => {
  const { t } = useI18n()
  const { user, hasPermission } = useAuth()
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.companies
      .list()
      .then((data) => {
        setCompanies(data)
        setLoading(false)
      })
      .catch(() => {
        setError(t('companies.loadError'))
        setLoading(false)
      })
  }, [t])

  const isSuperAdmin = user?.role === 'super_admin'

  return (
    <div className="companies-page">
      <div className="page-header">
        <h1>{t('companies.title')}</h1>
        {isSuperAdmin && hasPermission('companies.create') && (
          <button className="btn-primary" onClick={() => {}}>
            {t('companies.create')}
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
              <th>{t('companies.name')}</th>
              <th>{t('companies.country')}</th>
              <th>{t('companies.currency')}</th>
              <th>{t('companies.status')}</th>
              <th>{t('companies.plan')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <tr key={company.id}>
                <td>{company.name}</td>
                <td>{company.country}</td>
                <td>{company.currency}</td>
                <td>
                  <span className={`status-badge status-${company.status}`}>
                    {company.status}
                  </span>
                </td>
                <td>{company.plan}</td>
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

export default CompaniesPage
