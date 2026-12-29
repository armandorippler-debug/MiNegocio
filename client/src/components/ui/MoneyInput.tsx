import type { CSSProperties } from 'react'
import { getCurrencyDecimals } from '../../../../shared/regional'
import type { Currency } from '../../../../shared/types'

export function formatMinorDigits(
  minor: number | null | undefined,
  currency: Currency,
  allowEmpty = false,
): string {
  if (minor === null || minor === undefined || !Number.isFinite(minor)) {
    return allowEmpty ? '' : currency === 'PYG' ? '0' : '0,00'
  }
  const safe = Math.max(0, Math.round(minor))
  const decimals = getCurrencyDecimals(currency)
  if (decimals === 0) {
    return new Intl.NumberFormat('es-PY', { maximumFractionDigits: 0 }).format(safe)
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe / Math.pow(10, decimals))
}

export function parseMoneyDigits(raw: string, allowEmpty = false): number | null {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return allowEmpty ? null : 0
  return Number.parseInt(digits, 10)
}

export function MoneyInput({
  id,
  currency,
  valueMinor,
  onChangeMinor,
  allowEmpty = false,
  disabled = false,
  required = false,
  placeholder,
  style,
  ariaLabel,
}: {
  id?: string
  currency: Currency
  valueMinor: number | null | undefined
  onChangeMinor: (minor: number | null) => void
  allowEmpty?: boolean
  disabled?: boolean
  required?: boolean
  placeholder?: string
  style?: CSSProperties
  ariaLabel?: string
}) {
  const display = formatMinorDigits(valueMinor, currency, allowEmpty)

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      value={display}
      disabled={disabled}
      required={required}
      placeholder={placeholder ?? (currency === 'PYG' ? '0' : '0,00')}
      style={style}
      onChange={(e) => onChangeMinor(parseMoneyDigits(e.target.value, allowEmpty))}
    />
  )
}

export function MoneyField({
  id,
  label,
  currency,
  valueMinor,
  onChangeMinor,
  allowEmpty = false,
  disabled = false,
  required = false,
  placeholder,
}: {
  id?: string
  label: string
  currency: Currency
  valueMinor: number | null | undefined
  onChangeMinor: (minor: number | null) => void
  allowEmpty?: boolean
  disabled?: boolean
  required?: boolean
  placeholder?: string
}) {
  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      <div>
        <MoneyInput
          id={id}
          currency={currency}
          valueMinor={valueMinor}
          onChangeMinor={onChangeMinor}
          allowEmpty={allowEmpty}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
        />
      </div>
    </div>
  )
}
