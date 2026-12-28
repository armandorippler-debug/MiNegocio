import { describe, it, expect } from 'vitest'

// Test the translation lookup logic directly
const esTranslations = {
  app: { name: 'MiNegocio', tagline: 'Tu negocio, a tu manera.' },
  common: { loading: 'Cargando...', save: 'Guardar' },
  auth: { login: 'Iniciar sesión', logout: 'Cerrar sesión' },
  dashboard: { title: 'Panel Comercial' }
}

const ptBRTranslations = {
  app: { name: 'MiNegocio', tagline: 'Seu negócio, do seu jeito.' },
  common: { loading: 'Carregando...', save: 'Salvar' },
  auth: { login: 'Entrar', logout: 'Sair' },
  dashboard: { title: 'Painel Comercial' }
}

function t(key: string, language: 'es' | 'pt-BR'): string {
  const translations: Record<string, Record<string, unknown>> = {
    es: esTranslations,
    'pt-BR': ptBRTranslations
  }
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
}

describe('i18n translations', () => {
  it('returns Spanish translations', () => {
    expect(t('app.name', 'es')).toBe('MiNegocio')
    expect(t('auth.login', 'es')).toBe('Iniciar sesión')
    expect(t('dashboard.title', 'es')).toBe('Panel Comercial')
  })

  it('returns Portuguese translations', () => {
    expect(t('app.name', 'pt-BR')).toBe('MiNegocio')
    expect(t('auth.login', 'pt-BR')).toBe('Entrar')
    expect(t('dashboard.title', 'pt-BR')).toBe('Painel Comercial')
  })

  it('returns key when translation not found', () => {
    expect(t('nonexistent.key', 'es')).toBe('nonexistent.key')
  })

  it('returns key when language not found', () => {
    expect(t('app.name', 'fr' as 'es' | 'pt-BR')).toBe('app.name')
  })
})
