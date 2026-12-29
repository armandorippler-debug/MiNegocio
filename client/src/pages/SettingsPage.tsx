import { Link } from 'react-router-dom'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { Preferences } from '../components/ui/System'
import { ExchangeSettingsCard } from '../components/settings/ExchangeSettingsCard'

const SettingsPage: React.FC = () => {
  const { t } = useI18n()
  const { hasPermission } = useAuth()

  return (
    <section className="settings-page">
      <div className="ds-page-head">
        <h1>{t('settings.title')}</h1>
      </div>

      <div className="ds-form">
        <ExchangeSettingsCard />

        <section className="card settings-section">
          <h3>{t('settings.futureTitle')}</h3>
          <p style={{ color: 'var(--color-text-secondary)' }}>{t('settings.futureDesc')}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Preferences />
            {hasPermission('companies.view') && (
              <Link className="ds-btn secondary" to="/companies">
                {t('companies.profileTitle')}
              </Link>
            )}
          </div>
        </section>
      </div>
    </section>
  )
}

export default SettingsPage
