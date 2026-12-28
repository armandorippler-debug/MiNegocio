import { useState, useEffect } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import type { Company } from '../../../shared/types'

const SettingsPage: React.FC = () => {
  const { t } = useI18n()
  const { user, hasPermission } = useAuth()
  const [company, setCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const companyId = user?.companyId
    if (!companyId) {
      setLoading(false)
      return
    }
    api.companies
      .get(companyId)
      .then((data) => {
        setCompany(data)
        setLoading(false)
      })
      .catch(() => {
        setError(t('settings.loadError'))
        setLoading(false)
      })
  }, [user?.companyId, t])

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>{t('settings.title')}</h1>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading ? (
        <div className="loading">{t('common.loading')}</div>
      ) : company ? (
        <div className="settings-form">
          <div className="settings-section">
            <h3>{t('settings.companyInfo')}</h3>
            <div className="form-group">
              <label>{t('settings.name')}</label>
              <p>{company.name}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.legalName')}</label>
              <p>{company.legalName}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.taxId')}</label>
              <p>{company.taxId}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.country')}</label>
              <p>{company.country}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.email')}</label>
              <p>{company.email}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.phone')}</label>
              <p>{company.phone}</p>
            </div>
          </div>

          <div className="settings-section">
            <h3>{t('settings.regionalSettings')}</h3>
            <div className="form-group">
              <label>{t('settings.language')}</label>
              <p>{company.language}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.currency')}</label>
              <p>{company.currency}</p>
            </div>
            <div className="form-group">
              <label>{t('settings.timezone')}</label>
              <p>{company.timezone}</p>
            </div>
          </div>

          {hasPermission('subscription.view') && (
            <div className="settings-section">
              <h3>{t('settings.subscription')}</h3>
              <div className="form-group">
                <label>{t('settings.plan')}</label>
                <p>{company.plan}</p>
              </div>
              <div className="form-group">
                <label>{t('settings.subscriptionStatus')}</label>
                <p>{company.subscriptionStatus}</p>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default SettingsPage
