import type { Currency } from './types'
import { getCurrencyDecimals, getCurrencySymbol } from './regional'

export function toMinorUnits(amount: number, currency: Currency): number {
  const decimals = getCurrencyDecimals(currency)
  return Math.round(amount * Math.pow(10, decimals))
}

export function fromMinorUnits(minorUnits: number, currency: Currency): number {
  const decimals = getCurrencyDecimals(currency)
  return minorUnits / Math.pow(10, decimals)
}

export function formatAmount(
  minorUnits: number,
  currency: Currency,
  locale: string
): string {
  const amount = fromMinorUnits(minorUnits, currency)
  const symbol = getCurrencySymbol(currency)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: getCurrencyDecimals(currency),
    maximumFractionDigits: getCurrencyDecimals(currency)
  }).format(amount).replace(symbol, '').trim() + ' ' + symbol
}

export function add(
  a: number,
  b: number,
  _currency: Currency
): number {
  return a + b
}

export function subtract(
  a: number,
  b: number,
  _currency: Currency
): number {
  return a - b
}

export function multiply(
  amount: number,
  multiplier: number,
  currency: Currency
): number {
  return Math.round(amount * multiplier * Math.pow(10, getCurrencyDecimals(currency))) /
    Math.pow(10, getCurrencyDecimals(currency))
}

export function calculateTotal(
  items: { price: number; quantity: number }[],
  currency: Currency
): number {
  return items.reduce((sum, item) => add(sum, item.price * item.quantity, currency), 0)
}