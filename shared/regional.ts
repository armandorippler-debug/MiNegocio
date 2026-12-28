import type { Currency, Language, RegionalSettings } from './types'

export const REGIONAL_PRESETS: Record<string, Partial<RegionalSettings>> = {
  PY: {
    country: 'PY',
    language: 'es' as Language,
    currency: 'PYG' as Currency,
    timezone: 'America/Asuncion',
    dateFormat: 'dd/MM/yyyy',
    numberFormat: 'es-PY',
    taxId: 'RUC'
  },
  BR: {
    country: 'BR',
    language: 'pt-BR' as Language,
    currency: 'BRL' as Currency,
    timezone: 'America/Sao_Paulo',
    dateFormat: 'dd/MM/yyyy',
    numberFormat: 'pt-BR',
    taxId: 'CPF/CNPJ'
  }
}

export const CURRENCY_DECIMALS: Record<Currency, number> = {
  PYG: 0,
  BRL: 2,
  USD: 2
}

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  PYG: '₲',
  BRL: 'R$',
  USD: '$'
}

export function getRegionalPreset(country: string): Partial<RegionalSettings> {
  return REGIONAL_PRESETS[country] || {}
}

export function getCurrencyDecimals(currency: Currency): number {
  return CURRENCY_DECIMALS[currency] ?? 2
}

export function getCurrencySymbol(currency: Currency): string {
  return CURRENCY_SYMBOLS[currency] ?? '$'
}