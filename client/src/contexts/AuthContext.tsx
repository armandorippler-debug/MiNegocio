import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import type { User, Permission } from '../../../shared/types'
import { api } from '../services/api'
const key = 'minenegocio-token'
interface Auth {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  applySession: (token: string, user: User) => void
  logout: () => Promise<void>
  hasPermission: (permission: Permission) => boolean
}
const AuthContext = createContext<Auth | null>(null)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  function clear() {
    sessionStorage.removeItem(key)
    setUser(null)
  }
  useEffect(() => {
    localStorage.removeItem('minenegocio-user')
    localStorage.removeItem(key)
    let active = true
    const token = sessionStorage.getItem(key)
    if (import.meta.env.DEV && token) {
      api
        .session()
        .then((u) => {
          if (active) setUser(u)
        })
        .catch(() => {
          if (active) clear()
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    } else {
      clear()
      setLoading(false)
    }
    window.addEventListener('session-ended', clear)
    return () => {
      active = false
      window.removeEventListener('session-ended', clear)
    }
  }, [])
  useEffect(() => {
    if (!user) return
    let active = true
    const refresh = async () => {
      try {
        const current = await api.session()
        if (active) setUser(current)
      } catch {
        if (active) clear()
      }
    }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 60000)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [user])
  async function login(email: string, password: string) {
    const result = await api.login(email, password)
    sessionStorage.setItem(key, result.token)
    setUser(result.user)
    return result.user
  }
  function applySession(token: string, nextUser: User) {
    sessionStorage.setItem(key, token)
    setUser(nextUser)
  }
  async function logout() {
    const pending = api.logout()
    clear()
    await pending.catch(() => undefined)
  }
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        applySession,
        logout,
        hasPermission: (p) => user?.permissions.includes(p) ?? false,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw Error('Missing AuthProvider')
  return context
}
