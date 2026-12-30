import { useEffect, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { api } from '../../services/api'
import { Button, Field } from '../ui/System'
import { MoneyField } from '../ui/MoneyInput'
import { convertMinorAmount, normalizeExchangeConfig } from '../../../../shared/exchange'
import { formatAmount, fromMinorUnits, toMinorUnits } from '../../../../shared/monetary'
import type { Company, Currency } from '../../../../shared/types'

const ALL_CURRENCIES: Currency[] = ['PYG', 'BRL', 'USD']

export function ExchangeSettingsCard() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [company, setCompany] = useState<Company | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [showInStorefront, setShowInStorefront] = useState(false)
  const [secondaryCurrency, setSecondaryCurrency] = useState<Currency>('BRL')
  const [brlToPyg, setBrlToPyg] = useState('1400')
  const [usdToPyg, setUsdToPyg] = useState('7800')
  const [usdToBrl, setUsdToBrl] = useState('5.5')
  const [simAmount, setSimAmount] = useState('100000')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canEdit = hasPermission('companies.edit')

  useEffect(() => {
    if (!user?.companyId) return
    api.companies
      .get(user.companyId)
      .then((c) => {
        setCompany(c)
        const cfg = normalizeExchangeConfig(c.settings.exchangeRates, c.currency)
        setEnabled(cfg.enabled)
        setShowInStorefront(cfg.showInStorefront)
        setSecondaryCurrency(cfg.secondaryCurrency)
        setBrlToPyg(String(cfg.rates.brlToPyg))
        setUsdToPyg(String(cfg.rates.usdToPyg))
        setUsdToBrl(String(cfg.rates.usdToBrl))
        setSimAmount(c.currency === 'PYG' ? '140000' : '100')
      })
      .catch(() => {})
  }, [user?.companyId])

  if (!company) return null

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'
  const rates = {
    brlToPyg: Number(brlToPyg) || 0,
    usdToPyg: Number(usdToPyg) || 0,
    usdToBrl: Number(usdToBrl) || 0,
  }
  const simNum = Number(simAmount)
  const simMinor = Number.isFinite(simNum) && simNum >= 0 ? toMinorUnits(simNum, company.currency) : 0
  const convertedSim = convertMinorAmount(simMinor, company.currency, secondaryCurrency, rates)
  const secondaryOptions = ALL_CURRENCIES.filter((c) => c !== company.currency)
  const savedCfg = normalizeExchangeConfig(company.settings.exchangeRates, company.currency)
  const isDirty =
    enabled !== savedCfg.enabled ||
    showInStorefront !== savedCfg.showInStorefront ||
    secondaryCurrency !== savedCfg.secondaryCurrency ||
    rates.brlToPyg !== savedCfg.rates.brlToPyg ||
    rates.usdToPyg !== savedCfg.rates.usdToPyg ||
    rates.usdToBrl !== savedCfg.rates.usdToBrl

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!company || busy || !canEdit) return
    if (rates.brlToPyg <= 0 || rates.usdToPyg <= 0 || rates.usdToBrl <= 0) {
      setError(t('exchange.saveError'))
      return
    }
    setBusy(true)
    setSaved(false)
    setError(null)
    try {
      const updated = await api.companies.setExchange(company.id, {
        enabled,
        showInStorefront,
        secondaryCurrency,
        rates,
      })
      setCompany(updated)
      setSaved(true)
    } catch {
      setError(t('exchange.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card settings-section">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
        <ArrowLeftRight size={19} />
        <h3 style={{ margin: 0 }}>{t('exchange.title')}</h3>
      </div>
      <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
        {t('exchange.subtitle').replace('{{currency}}', company.currency)}
      </p>

      <form className="ds-form" onSubmit={save}>
        <label className="permission-item">
          <input
            type="checkbox"
            checked={enabled}
            disabled={!canEdit}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>{t('exchange.enabled')}</span>
        </label>

        {enabled && (
          <>
            <label className="permission-item">
              <input
                type="checkbox"
                checked={showInStorefront}
                disabled={!canEdit}
                onChange={(e) => setShowInStorefront(e.target.checked)}
              />
              <span>{t('exchange.showInStorefront')}</span>
            </label>

            <div className="ds-field">
              <label htmlFor="ex-secondary">{t('exchange.secondaryCurrency')}</label>
              <div>
                <select
                  id="ex-secondary"
                  value={secondaryCurrency}
                  disabled={!canEdit}
                  onChange={(e) => setSecondaryCurrency(e.target.value as Currency)}
                >
                  {secondaryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ds-form-grid">
              <Field
                id="ex-brl-pyg"
                type="number"
                step="0.01"
                min="0.01"
                label={t('exchange.brlToPyg')}
                value={brlToPyg}
                disabled={!canEdit}
                onChange={(e) => setBrlToPyg(e.target.value)}
                required
              />
              <Field
                id="ex-usd-pyg"
                type="number"
                step="0.01"
                min="0.01"
                label={t('exchange.usdToPyg')}
                value={usdToPyg}
                disabled={!canEdit}
                onChange={(e) => setUsdToPyg(e.target.value)}
                required
              />
              <Field
                id="ex-usd-brl"
                type="number"
                step="0.01"
                min="0.01"
                label={t('exchange.usdToBrl')}
                value={usdToBrl}
                disabled={!canEdit}
                onChange={(e) => setUsdToBrl(e.target.value)}
                required
              />
            </div>

            <div
              className="mn-exchange-simulator"
              style={{
                padding: '0.875rem',
                borderRadius: '12px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg)',
              }}
            >
              <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: 'var(--text-sm)' }}>
                {t('exchange.simulator')}
              </strong>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                <MoneyField
                  id="ex-sim"
                  label={t('exchange.simulatorAmount').replace('{{currency}}', company.currency)}
                  currency={company.currency}
                  valueMinor={simMinor}
                  onChangeMinor={(m) =>
                    setSimAmount(String(fromMinorUnits(m ?? 0, company.currency)))
                  }
                />
                <span style={{ paddingBottom: '0.6rem', color: 'var(--color-text-secondary)' }}>
                  {t('exchange.equivalentTo')}:{' '}
                  <strong>
                    {convertedSim !== null
                      ? formatAmount(convertedSim, secondaryCurrency, locale)
                      : '—'}
                  </strong>
                </span>
              </div>
            </div>
          </>
        )}

        {error && <p role="alert">{error}</p>}
        {saved && <p className="ds-note">{t('exchange.saved')}</p>}

        {canEdit && (
          <div className="ds-form-actions">
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        )}
      </form>
    </section>
  )
}
