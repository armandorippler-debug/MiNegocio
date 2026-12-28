import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { useApp } from '../contexts/AppContext'

interface SuperAdminLayoutProps {
  children: ReactNode
}

const SuperAdminLayout: React.FC<SuperAdminLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth()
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
          <Link to="/superadmin" className="nav-link active" onClick={() => navigate('/superadmin')}>
            {t('nav.dashboard')}
          </Link>
          <Link to="/superadmin/companies" className="nav-link" onClick={() => navigate('/superadmin/companies')}>
            {t('nav.company')}
          </Link>
          <Link to="/superadmin/plans" className="nav-link" onClick={() => navigate('/superadmin/plans')}>
            {t('nav.plans')}
          </Link>
          <Link to="/superadmin/subscriptions" className="nav-link" onClick={() => navigate('/superadmin/subscriptions')}>
            {t('nav.billing')}
          </Link>
          <Link to="/superadmin/domains" className="nav-link" onClick={() => navigate('/superadmin/domains')}>
            {t('superadmin.domains')}
          </Link>
          <Link to="/superadmin/modules" className="nav-link" onClick={() => navigate('/superadmin/modules')}>
            {t('superadmin.modules')}
          </Link>
          <Link to="/superadmin/audit" className="nav-link" onClick={() => navigate('/superadmin/audit')}>
            {t('superadmin.audit')}
          </Link>
          <Link to="/settings" className="nav-link" onClick={() => navigate('/settings')}>
            {t('nav.settings')}
          </Link>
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

export default SuperAdminLayout
