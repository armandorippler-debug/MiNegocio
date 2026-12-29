import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Permission, User } from '../../../../shared/types'
import { useAuth } from '../../contexts/AuthContext'
const company: Record<string, Permission> = {
  '/dashboard': 'dashboard.view',
  '/products': 'products.view',
  '/categories': 'categories.view',
  '/orders': 'orders.view',
  '/quotes': 'quotes.view',
  '/customers': 'customers.view',
  '/reports': 'reports.view',
  '/import': 'products.create',
  '/users': 'users.view',
  '/employees': 'users.view',
  '/roles': 'roles.view',
  '/companies': 'companies.view',
  '/settings': 'settings.view',
  '/permissions': 'permissions.view',
}
const platform: Record<string, Permission> = {
  '/superadmin': 'companies.view',
  '/superadmin/companies': 'companies.view',
  '/superadmin/plans': 'subscription.view',
  '/superadmin/subscriptions': 'subscription.view',
  '/superadmin/domains': 'companies.edit',
  '/superadmin/modules': 'subscription.manage',
  '/superadmin/audit': 'reports.view',
}
export function accessible(user: User | null, path: string) {
  if (!user) return false
  if (user.role === 'buyer') return path === '/store'
  const rules = user.role === 'super_admin' ? platform : company
  return Object.hasOwn(rules, path) && user.permissions.includes(rules[path])
}
export function home(user: User) {
  return (
    ['/store', ...Object.keys(platform), ...Object.keys(company)].find((p) => accessible(user, p)) ?? '/login'
  )
}
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/login" replace />
  return accessible(user, pathname) ? <>{children}</> : <Navigate to={home(user)} replace />
}
