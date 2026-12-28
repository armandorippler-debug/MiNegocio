import { accessible } from '../components/auth/ProtectedRoute'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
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
          {Object.entries({
            '/superadmin': 'nav.dashboard',
            '/superadmin/companies': 'nav.company',
            '/superadmin/plans': 'nav.plans',
            '/superadmin/subscriptions': 'nav.billing',
            '/superadmin/domains': 'superadmin.domains',
            '/superadmin/modules': 'superadmin.modules',
            '/superadmin/audit': 'superadmin.audit',
          }).map(
            ([path, key]) =>
              accessible(user, path) && (
                <NavLink
                  end
                  key={path}
                  to={path}
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  {t(key)}
                </NavLink>
              ),
          )}
        </nav>
        <div className="sidebar-footer">
          <p>{user?.name}</p>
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
            <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} className="theme-toggle">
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
