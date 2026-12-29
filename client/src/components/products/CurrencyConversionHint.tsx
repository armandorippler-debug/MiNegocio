import { useState } from 'react'
import { useI18n } from '../../contexts/I18nContext'
import { convertMinorAmount } from '../../../../shared/exchange'
import { formatAmount, fromMinorUnits, toMinorUnits } from '../../../../shared/monetary'
import type { Currency, ExchangeRateConfig } from '../../../../shared/types'

export function CurrencyConversionHint({
  amountMinor,
  baseCurrency,
  exchange,
  locale,
  onApplyBaseMajor,
}: {
  amountMinor: number
  baseCurrency: Currency
  exchange?: ExchangeRateConfig | null
  locale: string
  onApplyBaseMajor?: (majorValue: string) => void
}) {
  const { t } = useI18n()
  const [secondaryInput, setSecondaryInput] = useState('')

  if (!exchange?.enabled) return null

  const secondary = exchange.secondaryCurrency
  const converted =
    Number.isFinite(amountMinor) && amountMinor > 0
      ? convertMinorAmount(amountMinor, baseCurrency, secondary, exchange.rates)
      : null

  function applySecondary() {
    if (!onApplyBaseMajor || !exchange) return
    const num = Number(secondaryInput)
    if (!Number.isFinite(num) || num <= 0) return
    const secMinor = toMinorUnits(num, secondary)
    const baseMinor = convertMinorAmount(secMinor, secondary, baseCurrency, exchange.rates)
    if (baseMinor === null) return
    onApplyBaseMajor(String(fromMinorUnits(baseMinor, baseCurrency)))
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
        marginTop: '0.25rem',
        fontSize: 'var(--text-xs)',
        color: 'var(--color-text-secondary)',
      }}
    >
      <span>
        {t('exchange.equivalentTo')}:{' '}
        <strong>{converted !== null ? formatAmount(converted, secondary, locale) : '—'}</strong>
      </span>
      {onApplyBaseMajor && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <input
            type="number"
            step="any"
            min="0"
            placeholder={t('exchange.convertFromSecondary').replace('{{currency}}', secondary)}
            value={secondaryInput}
            onChange={(e) => setSecondaryInput(e.target.value)}
            style={{
              width: '170px',
              padding: '0.3rem 0.5rem',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
              fontSize: 'var(--text-xs)',
            }}
          />
          <button
            type="button"
            className="ds-btn quiet"
            style={{ padding: '0.3rem 0.6rem', fontSize: 'var(--text-xs)' }}
            onClick={applySecondary}
          >
            {t('exchange.applyValue').replace('{{currency}}', baseCurrency)}
          </button>
        </div>
      )}
    </div>
  )
}
