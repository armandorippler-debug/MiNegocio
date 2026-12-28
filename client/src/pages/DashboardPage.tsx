import { useI18n } from '../contexts/I18nContext'
import { useApp } from '../contexts/AppContext'
import { formatAmount } from '../../../shared/monetary'
import type { Currency } from '../../../shared/types'

const DashboardPage: React.FC = () => {
  const { t } = useI18n()
  const { company } = useApp()
  const currency = company?.regionalSettings.currency || 'PYG'
  const locale = company?.regionalSettings.numberFormat || 'es-PY'

  return (
    <div className="dashboard-page">
      <h1>{t('dashboard.title')}</h1>
      <div className="dashboard-grid">
        <div className="card">
          <h3>{t('dashboard.totalSales')}</h3>
          <p>{formatAmount(0, currency as Currency, locale)}</p>
        </div>
        <div className="card">
          <h3>{t('dashboard.totalOrders')}</h3>
          <p>0</p>
        </div>
        <div className="card">
          <h3>{t('dashboard.totalCustomers')}</h3>
          <p>0</p>
        </div>
        <div className="card">
          <h3>{t('dashboard.totalProducts')}</h3>
          <p>0</p>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage