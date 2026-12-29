import { describe, expect, it } from 'vitest'
import {
  convertMinorAmount,
  DEFAULT_EXCHANGE_RATES,
  defaultSecondaryCurrency,
  normalizeExchangeConfig,
} from '../../../shared/exchange'

describe('shared exchange conversions', () => {
  it('converts PYG to BRL and back using minor units', () => {
    const brlMinor = convertMinorAmount(140_000, 'PYG', 'BRL', DEFAULT_EXCHANGE_RATES)
    expect(brlMinor).toBe(10_000) // R$ 100,00 = 10000 centavos

    const backToPyg = convertMinorAmount(10_000, 'BRL', 'PYG', DEFAULT_EXCHANGE_RATES)
    expect(backToPyg).toBe(140_000)
  })

  it('converts USD to PYG and BRL accurately', () => {
    expect(convertMinorAmount(10_00, 'USD', 'PYG', DEFAULT_EXCHANGE_RATES)).toBe(78_000)
    expect(convertMinorAmount(10_00, 'USD', 'BRL', DEFAULT_EXCHANGE_RATES)).toBe(55_00)
  })

  it('returns identical amount when source and target currencies match', () => {
    expect(convertMinorAmount(50_000, 'PYG', 'PYG', DEFAULT_EXCHANGE_RATES)).toBe(50_000)
  })

  it('rejects negative or invalid amounts', () => {
    expect(convertMinorAmount(-100, 'PYG', 'BRL', DEFAULT_EXCHANGE_RATES)).toBeNull()
    expect(convertMinorAmount(Number.NaN, 'PYG', 'BRL', DEFAULT_EXCHANGE_RATES)).toBeNull()
  })

  it('normalizes defaults based on company base currency', () => {
    expect(defaultSecondaryCurrency('PYG')).toBe('BRL')
    expect(defaultSecondaryCurrency('BRL')).toBe('PYG')
    const cfg = normalizeExchangeConfig({ enabled: true, secondaryCurrency: 'PYG' }, 'PYG')
    expect(cfg.secondaryCurrency).toBe('BRL')
    expect(cfg.rates.brlToPyg).toBe(DEFAULT_EXCHANGE_RATES.brlToPyg)
  })
})
