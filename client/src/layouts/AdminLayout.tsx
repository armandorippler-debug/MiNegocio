import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  const navigate = useNavigate()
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
          <Link to="/dashboard" className="nav-link active" onClick={() => navigate('/dashboard')}>
            {t('nav.dashboard')}
          </Link>
          {hasPermission('companies.view') && (
            <Link to="/companies" className="nav-link" onClick={() => navigate('/companies')}>
              {t('nav.company')}
            </Link>
          )}
          {hasPermission('users.view') && (
            <Link to="/users" className="nav-link" onClick={() => navigate('/users')}>
              {t('nav.users')}
            </Link>
          )}
          {hasPermission('roles.view') && (
            <Link to="/roles" className="nav-link" onClick={() => navigate('/roles')}>
              {t('nav.roles')}
            </Link>
          )}
          {hasPermission('products.view') && (
            <Link to="/products" className="nav-link" onClick={() => navigate('/products')}>
              {t('nav.products')}
            </Link>
          )}
          {hasPermission('customers.view') && (
            <Link to="/customers" className="nav-link" onClick={() => navigate('/customers')}>
              {t('nav.customers')}
            </Link>
          )}
          {hasPermission('employees.view') && (
            <Link to="/employees" className="nav-link" onClick={() => navigate('/employees')}>
              {t('nav.employees')}
            </Link>
          )}
          {hasPermission('orders.view') && (
            <Link to="/orders" className="nav-link" onClick={() => navigate('/orders')}>
              {t('nav.orders')}
            </Link>
          )}
          {hasPermission('quotes.view') && (
            <Link to="/quotes" className="nav-link" onClick={() => navigate('/quotes')}>
              {t('nav.quotes')}
            </Link>
          )}
          {hasPermission('finance.view') && (
            <Link to="/finance" className="nav-link" onClick={() => navigate('/finance')}>
              {t('nav.finance')}
            </Link>
          )}
          {hasPermission('settings.view') && (
            <Link to="/settings" className="nav-link" onClick={() => navigate('/settings')}>
              {t('nav.settings')}
            </Link>
          )}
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