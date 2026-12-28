import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'

const StorePage: React.FC = () => {
  const { t } = useI18n()
  const { user } = useAuth()

  return (
    <div className="store-page">
      <h1>{t('store.title')}</h1>
      <p>{t('store.welcome')} {user?.name || ''}</p>
      <div className="store-grid">
        <div className="card">
          <h3>{t('store.myOrders')}</h3>
          <p>{t('store.noOrders')}</p>
        </div>
        <div className="card">
          <h3>{t('store.favorites')}</h3>
          <p>{t('store.noFavorites')}</p>
        </div>
        <div className="card">
          <h3>{t('store.profile')}</h3>
          <p>{user?.email}</p>
        </div>
      </div>
    </div>
  )
}

export default StorePage
