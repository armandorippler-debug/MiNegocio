import { type ReactNode } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'

interface AdminLayoutProps {
  children: ReactNode
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { user } = useAuth()
  const { t } = useI18n()

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-text">MiNegocio</span>
        </div>
        <nav className="sidebar-nav">
          <a href="/dashboard" className="nav-link active">
            {t('nav.dashboard')}
          </a>
          <a href="/products" className="nav-link">
            {t('nav.products')}
          </a>
          <a href="/customers" className="nav-link">
            {t('nav.customers')}
          </a>
          <a href="/employees" className="nav-link">
            {t('nav.employees')}
          </a>
          <a href="/orders" className="nav-link">
            {t('nav.orders')}
          </a>
          <a href="/quotes" className="nav-link">
            {t('nav.quotes')}
          </a>
          <a href="/finance" className="nav-link">
            {t('nav.finance')}
          </a>
          <a href="/settings" className="nav-link">
            {t('nav.settings')}
          </a>
        </nav>
        <div className="sidebar-footer">
          <p>{user?.name || 'Usuario'}</p>
          <p style={{ fontSize: '0.75rem', opacity: 0.7 }}>{user?.role || ''}</p>
          <button className="btn-logout">{t('auth.logout')}</button>
        </div>
      </aside>
      <main className="admin-main">
        {children}
      </main>
    </div>
  )
}

export default AdminLayout