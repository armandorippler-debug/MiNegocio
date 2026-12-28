import { describe, it, expect } from 'vitest'
import { getRegionalPreset, getCurrencyDecimals } from '../../../shared/regional'
import type { Currency } from '../../../shared/types'

describe('regional utilities', () => {
  it('returns Paraguay preset', () => {
    const preset = getRegionalPreset('PY')
    expect(preset.country).toBe('PY')
    expect(preset.currency).toBe('PYG')
    expect(preset.timezone).toBe('America/Asuncion')
  })

  it('returns Brazil preset', () => {
    const preset = getRegionalPreset('BR')
    expect(preset.country).toBe('BR')
    expect(preset.currency).toBe('BRL')
    expect(preset.timezone).toBe('America/Sao_Paulo')
  })

  it('returns currency decimals', () => {
    expect(getCurrencyDecimals('PYG' as Currency)).toBe(0)
    expect(getCurrencyDecimals('BRL' as Currency)).toBe(2)
    expect(getCurrencyDecimals('USD' as Currency)).toBe(2)
  })
})