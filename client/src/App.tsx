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
  const { loading: authLoading, user } = useAuth()
  const { t } = useI18n()

  if (authLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        {t('common.loading')}
      </div>
    )
  }

  // Redirect after login based on role
  if (user && !authLoading) {
    if (user.role === 'super_admin' && window.location.pathname === '/dashboard') {
      return <Navigate to="/superadmin" replace />
    }
    if (user.role === 'buyer' && window.location.pathname === '/dashboard') {
      return <Navigate to="/store" replace />
    }
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<PublicLayout><LandingPage /></PublicLayout>} />
      <Route path="/login" element={<AuthLayout><LoginPage /></AuthLayout>} />

      {/* Superadmin routes */}
      <Route
        path="/superadmin"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <SuperAdminDashboard />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/companies"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <CompaniesPage />
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/plans"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <div className="dashboard-page"><h1>{t('plans.title')}</h1></div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/subscriptions"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <div className="dashboard-page"><h1>{t('subscriptions.title')}</h1></div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/domains"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <div className="dashboard-page"><h1>{t('superadmin.domains')}</h1></div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/modules"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <div className="dashboard-page"><h1>{t('superadmin.modules')}</h1></div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/audit"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <SuperAdminLayout>
              <div className="dashboard-page"><h1>{t('superadmin.audit')}</h1></div>
            </SuperAdminLayout>
          </ProtectedRoute>
        }
      />

      {/* Company admin / employee routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRoles={[]}>
            <AdminLayout>
              <DashboardPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/companies"
        element={
          <ProtectedRoute allowedRoles={[]}>
            <AdminLayout>
              <CompaniesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute allowedRoles={[]}>
            <AdminLayout>
              <UsersPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/roles"
        element={
          <ProtectedRoute allowedRoles={[]}>
            <AdminLayout>
              <RolesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/permissions"
        element={
          <ProtectedRoute allowedRoles={[]}>
            <AdminLayout>
              <PermissionsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute allowedRoles={[]}>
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
          <ProtectedRoute allowedRoles={['buyer']}>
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