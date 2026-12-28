import { useState, type ReactNode } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { useApp } from '../contexts/AppContext'

interface AdminLayoutProps {
  children: ReactNode
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { user, logout, hasPermission } = useAuth()
  const { t, language, setLanguage } = useI18n()
  const { theme, setTheme } = useApp()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = () => {
    logout()
  }

  return (
    <div className="admin-layout">
      <button className="mobile-menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
        ☰
      </button>

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-text">MiNegocio</span>
        </div>
        <nav className="sidebar-nav">
          <a href="/dashboard" className="nav-link active">
            {t('nav.dashboard')}
          </a>
          {hasPermission('companies.view') && (
            <a href="/companies" className="nav-link">
              {t('nav.company')}
            </a>
          )}
          {hasPermission('users.view') && (
            <a href="/users" className="nav-link">
              {t('nav.users')}
            </a>
          )}
          {hasPermission('roles.view') && (
            <a href="/roles" className="nav-link">
              {t('nav.roles')}
            </a>
          )}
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
          <button className="btn-logout" onClick={handleLogout}>
            {t('auth.logout')}
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div className="header-user">
            <span>{user?.name}</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'es' | 'pt-BR')}
              className="language-select"
            >
              <option value="es">Español</option>
              <option value="pt-BR">Português</option>
            </select>
            <button
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="theme-toggle"
            >
              {theme === 'light' ? t('common.dark') : t('common.light')}
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}

export default AdminLayout