import { formatAmount, fromMinorUnits, toMinorUnits } from './monetary'
import type { Currency, ExchangeRateConfig, ExchangeRatesMap } from './types'

export const DEFAULT_EXCHANGE_RATES: ExchangeRatesMap = {
  brlToPyg: 1400,
  usdToPyg: 7800,
  usdToBrl: 5.5,
}

export function defaultSecondaryCurrency(base: Currency): Currency {
  if (base === 'PYG') return 'BRL'
  if (base === 'BRL') return 'PYG'
  return 'PYG'
}

export function normalizeExchangeConfig(
  raw?: Partial<ExchangeRateConfig> | null,
  baseCurrency: Currency = 'PYG',
): ExchangeRateConfig {
  const secondary =
    raw?.secondaryCurrency && raw.secondaryCurrency !== baseCurrency
      ? raw.secondaryCurrency
      : defaultSecondaryCurrency(baseCurrency)

  const rate = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback

  return {
    enabled: Boolean(raw?.enabled),
    showInStorefront: Boolean(raw?.showInStorefront),
    secondaryCurrency: secondary,
    rates: {
      brlToPyg: rate(raw?.rates?.brlToPyg, DEFAULT_EXCHANGE_RATES.brlToPyg),
      usdToPyg: rate(raw?.rates?.usdToPyg, DEFAULT_EXCHANGE_RATES.usdToPyg),
      usdToBrl: rate(raw?.rates?.usdToBrl, DEFAULT_EXCHANGE_RATES.usdToBrl),
    },
  }
}

function unitRate(from: Currency, to: Currency, rates: ExchangeRatesMap): number | null {
  if (from === to) return 1
  if (from === 'BRL' && to === 'PYG') return rates.brlToPyg
  if (from === 'PYG' && to === 'BRL') return rates.brlToPyg > 0 ? 1 / rates.brlToPyg : null
  if (from === 'USD' && to === 'PYG') return rates.usdToPyg
  if (from === 'PYG' && to === 'USD') return rates.usdToPyg > 0 ? 1 / rates.usdToPyg : null
  if (from === 'USD' && to === 'BRL') return rates.usdToBrl
  if (from === 'BRL' && to === 'USD') return rates.usdToBrl > 0 ? 1 / rates.usdToBrl : null
  return null
}

/**
 * Converte um valor inteiro na menor unidade da moeda de origem
 * para um valor inteiro na menor unidade da moeda de destino.
 */
export function convertMinorAmount(
  amountMinor: number,
  from: Currency,
  to: Currency,
  rates: ExchangeRatesMap,
): number | null {
  if (!Number.isFinite(amountMinor) || amountMinor < 0) return null
  const rate = unitRate(from, to, rates)
  if (!rate || !Number.isFinite(rate) || rate <= 0) return null
  const major = fromMinorUnits(amountMinor, from)
  return toMinorUnits(major * rate, to)
}

export function formatSecondaryPrice(
  amountMinor: number,
  baseCurrency: Currency,
  exchange: ExchangeRateConfig | null | undefined,
  locale: string,
): string | null {
  if (!exchange?.enabled || !exchange.showInStorefront) return null
  const converted = convertMinorAmount(
    amountMinor,
    baseCurrency,
    exchange.secondaryCurrency,
    exchange.rates,
  )
  if (converted === null) return null
  return formatAmount(converted, exchange.secondaryCurrency, locale)
}
