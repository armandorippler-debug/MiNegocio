import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { useI18n } from './contexts/I18nContext'

// Layouts
import PublicLayout from './layouts/PublicLayout'
import AuthLayout from './layouts/AuthLayout'
import AdminLayout from './layouts/AdminLayout'
import BuyerLayout from './layouts/BuyerLayout'

// Pages
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import InviteAcceptPage from './pages/InviteAcceptPage'
import DashboardPage from './pages/DashboardPage'
import SuperAdminDashboard from './pages/SuperAdminDashboard'
import StorePage from './pages/StorePage'
import CompaniesPage from './pages/CompaniesPage'
import UsersPage from './pages/UsersPage'
import RolesPage from './pages/RolesPage'
import PermissionsPage from './pages/PermissionsPage'
import SettingsPage from './pages/SettingsPage'
import PlansPage from './pages/PlansPage'
import SubscriptionsPage from './pages/SubscriptionsPage'
import ModulesPage from './pages/ModulesPage'
import DomainsPage from './pages/DomainsPage'
import AuditPage from './pages/AuditPage'
import EmployeesPage from './pages/EmployeesPage'
import ProductsPage from './pages/ProductsPage'
import CategoriesPage from './pages/CategoriesPage'
import OrdersPage from './pages/OrdersPage'
import QuotesPage from './pages/QuotesPage'
import CustomersPage from './pages/CustomersPage'
import ReportsPage from './pages/ReportsPage'
import ImportPage from './pages/ImportPage'
import StorefrontPage from './pages/StorefrontPage'
import StorefrontProductPage from './pages/StorefrontProductPage'
import BuyerRegisterPage from './pages/BuyerRegisterPage'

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
      <Route
        path="/convite/:token"
        element={
          <AuthLayout>
            <InviteAcceptPage />
          </AuthLayout>
        }
      />
      <Route path="/loja/:slug" element={<StorefrontPage />} />
      <Route path="/loja/:slug/produto/:id" element={<StorefrontProductPage />} />
      <Route path="/loja/:slug/entrar" element={<BuyerRegisterPage initialTab="login" />} />
      <Route path="/loja/:slug/cadastro" element={<BuyerRegisterPage initialTab="register" />} />
      <Route
        path="/loja/:slug/conta"
        element={
          <ProtectedRoute>
            <BuyerLayout>
              <StorePage />
            </BuyerLayout>
          </ProtectedRoute>
        }
      />

      {/* Superadmin routes */}
      <Route
        path="/superadmin"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <SuperAdminDashboard />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/companies"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <CompaniesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/plans"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <PlansPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/subscriptions"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <SubscriptionsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/domains"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <DomainsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/modules"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <ModulesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/superadmin/audit"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <AuditPage />
            </AdminLayout>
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
        path="/products"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <ProductsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/categories"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <CategoriesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/orders"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <OrdersPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/quotes"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <QuotesPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/customers"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <CustomersPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <ReportsPage />
            </AdminLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/import"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <ImportPage />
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
        path="/employees"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <EmployeesPage />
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
            <BuyerLayout><StorePage /></BuyerLayout>
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
