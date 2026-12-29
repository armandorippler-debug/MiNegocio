import { describe, it, expect } from 'vitest'
import { toMinorUnits, fromMinorUnits, calculateTotal } from '../../../shared/monetary'
import { formatMinorDigits, parseMoneyDigits } from '../components/ui/MoneyInput'

describe('monetary utilities', () => {
  it('converts to minor units correctly', () => {
    expect(toMinorUnits(10.5, 'BRL')).toBe(1050)
    expect(toMinorUnits(1000, 'PYG')).toBe(1000)
  })

  it('converts from minor units correctly', () => {
    expect(fromMinorUnits(1050, 'BRL')).toBe(10.5)
    expect(fromMinorUnits(1000, 'PYG')).toBe(1000)
  })

  it('calculates total correctly', () => {
    const items = [
      { price: 1000, quantity: 2 },
      { price: 500, quantity: 1 }
    ]
    expect(calculateTotal(items, 'PYG')).toBe(2500)
  })

  it('formats and parses money input digits with dots', () => {
    expect(formatMinorDigits(1115000, 'PYG')).toBe('1.115.000')
    expect(formatMinorDigits(123456, 'BRL')).toBe('1.234,56')
    expect(formatMinorDigits(null, 'PYG', true)).toBe('')
    expect(parseMoneyDigits('1.115.000')).toBe(1115000)
    expect(parseMoneyDigits('1.234,56')).toBe(123456)
    expect(parseMoneyDigits('', true)).toBeNull()
  })
})