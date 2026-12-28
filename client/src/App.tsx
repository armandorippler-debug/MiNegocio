import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { useI18n } from './contexts/I18nContext'

// Layouts
import PublicLayout from './layouts/PublicLayout'
import AuthLayout from './layouts/AuthLayout'
import AdminLayout from './layouts/AdminLayout'
import SuperAdminLayout from './layouts/SuperAdminLayout'

// Pages
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SuperAdminDashboard from './pages/SuperAdminDashboard'
import StorePage from './pages/StorePage'
import CompaniesPage from './pages/CompaniesPage'
import UsersPage from './pages/UsersPage'
import RolesPage from './pages/RolesPage'
import PermissionsPage from './pages/PermissionsPage'
import SettingsPage from './pages/SettingsPage'

// Components
import ProtectedRoute from './components/auth/ProtectedRoute'

const App: React.FC = () => {
  const { loading: authLoading } = useAuth()
  const { t } = useI18n()

  if (authLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        {t('common.loading')}
      </div>
    )
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/"
        element={
          <PublicLayout>
            <LandingPage />
          </PublicLayout>
        }
      />
      <Route
        path="/login"
        element={
          <AuthLayout>
            <LoginPage />
          </AuthLayout>
        }
      />

      {/* Superadmin routes */}
      <Route
        path="/superadmin"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <SuperAdminDashboard />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/companies"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <CompaniesPage />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/plans"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <div className="dashboard-page">
                <h1>{t('plans.title')}</h1>
              </div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/subscriptions"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <div className="dashboard-page">
                <h1>{t('subscriptions.title')}</h1>
              </div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/domains"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <div className="dashboard-page">
                <h1>{t('superadmin.domains')}</h1>
              </div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/modules"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <div className="dashboard-page">
                <h1>{t('superadmin.modules')}</h1>
              </div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/audit"
        element={
          <ProtectedRoute>
            <SuperAdminLayout>
              <div className="dashboard-page">
                <h1>{t('superadmin.audit')}</h1>
              </div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Company admin / employee routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <DashboardPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/companies"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <CompaniesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <UsersPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/roles"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <RolesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/permissions"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <PermissionsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <SettingsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Buyer store route */}
      <Route
        path="/store"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <StorePage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
