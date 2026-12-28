import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { useEffect, useState } from 'react'

const SuperAdminDashboard: React.FC = () => {
  const { hasPermission } = useAuth()
  const { t } = useI18n()
  const [companies, setCompanies] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.companies
      .list()
      .then((data) => {
        setCompanies(data)
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
      })
  }, [t])

  if (loading) {
    return <div className="loading">{t('common.loading')}</div>
  }

  return (
    <div className="dashboard-page">
      <h1>{t('superadmin.dashboard')}</h1>
      <div className="dashboard-grid">
        <div className="card">
          <h3>{t('superadmin.totalCompanies')}</h3>
          <p>{companies.length}</p>
        </div>
        <div className="card">
          <h3>{t('superadmin.activeCompanies')}</h3>
          <p>{companies.filter((c) => c.status === 'active').length}</p>
        </div>
        <div className="card">
          <h3>{t('superadmin.suspendedCompanies')}</h3>
          <p>{companies.filter((c) => c.status === 'suspended').length}</p>
        </div>
        {hasPermission('finance.view') && (
          <div className="card">
            <h3>{t('superadmin.platformRevenue')}</h3>
            <p>$0</p>
          </div>
        )}
      </div>
      <div className="companies-page">
        <h2>{t('companies.title')}</h2>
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
                  <span className={`status-badge status-${company.status}`}>{company.status}</span>
                </td>
                <td>{company.plan}</td>
                <td>
                  <button className="btn-secondary">{t('common.view')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default SuperAdminDashboard
