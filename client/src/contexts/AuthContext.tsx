import { createContext, useContext, useState, useCallback, type ReactNode, useEffect } from 'react'
import type { User, UserRole } from '../../../shared/types'
import { DEMO_ACCOUNTS } from '../../../shared/mockData'

interface AuthContextType {
  user: User | null
  token: string | null
  login: (user: User, token: string) => void
  logout: () => void
  isAuthenticated: boolean
  hasPermission: (permission: string) => boolean
  hasRole: (role: UserRole) => boolean
  loading: boolean
  demoAccounts: Array<{ id: string; email: string; role: UserRole; companyId: string | null; name: string }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const login = useCallback((userData: User, tokenValue: string) => {
    setUser(userData)
    setToken(tokenValue)
    localStorage.setItem('minenegocio-user', JSON.stringify(userData))
    localStorage.setItem('minenegocio-token', tokenValue)
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    setToken(null)
    localStorage.removeItem('minenegocio-user')
    localStorage.removeItem('minenegocio-token')
  }, [])

  const hasPermission = useCallback((permission: string): boolean => {
    return user?.permissions?.includes(permission) ?? false
  }, [user])

  const hasRole = useCallback((role: UserRole): boolean => {
    return user?.role === role
  }, [user])

  const demoAccounts = DEMO_ACCOUNTS.map(({ id, email, role, companyId, name }) => ({
    id, email, role, companyId, name,
  }))

  useEffect(() => {
    const saved = localStorage.getItem('minenegocio-user')
    const savedToken = localStorage.getItem('minenegocio-token')
    if (saved && savedToken) {
      try {
        setUser(JSON.parse(saved))
        setToken(savedToken)
      } catch {
        setUser(null)
        setToken(null)
      }
    }
    setLoading(false)
  }, [])

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!user, hasPermission, hasRole, loading, demoAccounts }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}