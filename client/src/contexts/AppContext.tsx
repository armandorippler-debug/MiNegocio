import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Company } from '../../../shared/types'

interface AppContextType {
  company: Company | null
  setCompany: (company: Company) => void
  theme: 'light' | 'dark'
  setTheme: (theme: 'light' | 'dark') => void
  loading: boolean
}

const AppContext = createContext<AppContextType | undefined>(undefined)

export function AppProvider({ children }: { children: ReactNode }) {
  const [company, setCompany] = useState<Company | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(()=>localStorage.getItem('mn-theme')==='dark'?'dark':'light')

  return (
    <AppContext.Provider value={{ company, setCompany, theme, setTheme: value=>{setTheme(value);localStorage.setItem('mn-theme',value)}, loading: false }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within an AppProvider')
  }
  return context
}