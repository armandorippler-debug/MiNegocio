import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import type { Language } from '../../../shared/types'

import esTranslations from '../../../shared/locales/es.json'
import ptBRTranslations from '../../../shared/locales/pt-BR.json'

interface I18nContextType {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string) => string
}

const translations: Record<Language, Record<string, unknown>> = {
  es: esTranslations as Record<string, unknown>,
  'pt-BR': ptBRTranslations as Record<string, unknown>
}

const I18nContext = createContext<I18nContextType | undefined>(undefined)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('es')

  useEffect(() => {
    const saved = localStorage.getItem('minenegocio-language') as Language | null
    if (saved && (saved === 'es' || saved === 'pt-BR')) {
      setLanguageState(saved)
    }
  }, [])

  useEffect(()=>{document.documentElement.lang=language},[language])
  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem('minenegocio-language', lang)
  }, [])

  const t = useCallback((key: string): string => {
    const keys = key.split('.')
    let value: unknown = translations[language]
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = (value as Record<string, unknown>)[k]
      } else {
        return key
      }
    }
    return typeof value === 'string' ? value : key
  }, [language])

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider')
  }
  return context
}