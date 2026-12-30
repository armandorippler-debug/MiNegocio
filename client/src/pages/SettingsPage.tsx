import { Link } from 'react-router-dom'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { Preferences } from '../components/ui/System'
import { ExchangeSettingsCard } from '../components/settings/ExchangeSettingsCard'

const SettingsPage: React.FC = () => {
  const { t } = useI18n()
  const { hasPermission } = useAuth()

  return (
    <section className="settings-page mn-settings">
      <style>{`
@media(max-width:640px){
.mn-settings .mn-system-settings{display:none}
.mn-settings,.mn-settings .ds-form,.mn-settings .settings-section,.mn-settings .ds-field{min-width:0;max-width:100%;box-sizing:border-box}
.mn-settings .ds-page-head h1{font-size:1.2rem}
.mn-settings .settings-section{padding:.75rem;font-size:.85rem}
.mn-settings .settings-section h3{font-size:1rem}
.mn-settings .settings-section p{font-size:.8rem;line-height:1.4;margin-bottom:.5rem!important}
.mn-settings .ds-form{gap:.65rem}
.mn-settings .ds-form-grid{grid-template-columns:minmax(0,1fr)!important;gap:.5rem}
.mn-settings .ds-field input,.mn-settings .ds-field select{min-width:0;max-width:100%;box-sizing:border-box}
.mn-settings .permission-item{font-size:.85rem;gap:.5rem}
.mn-settings .ds-form-actions button[type=submit]{width:100%;justify-content:center}
.mn-settings .mn-exchange-simulator{padding:.6rem!important}
.mn-settings .mn-exchange-simulator>div{gap:.35rem!important}
}
`}</style>
      <div className="ds-page-head">
        <h1>{t('settings.title')}</h1>
      </div>

      <div className="ds-form">
        <ExchangeSettingsCard />

        <section className="card settings-section mn-system-settings">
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
