import { useEffect, useState } from 'react'
import { CalendarClock, CheckCircle2, Plus, RotateCcw, Trash2, Wallet } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { api } from '../../services/api'
import { Button } from '../ui/System'
import { MoneyInput } from '../ui/MoneyInput'
import { OrderPaymentBadge, resolveOrderPaymentStatus } from './OrderTracker'
import { formatAmount } from '../../../../shared/monetary'
import type { Order, OrderPaymentMethod } from '../../../../shared/types'

const PAYMENT_METHODS: OrderPaymentMethod[] = ['cash', 'transfer', 'pix', 'card', 'other']

const COMPACT_BTN_STYLE = {
  padding: '0.36rem 0.72rem',
  fontSize: 'var(--text-xs)',
  minHeight: '34px',
}

type DraftInstallment = { amountMinor: number; dueDate: string }

function buildAutoDrafts(
  remainingMinor: number,
  count: number,
  firstDateStr: string,
  intervalDays: number,
): DraftInstallment[] {
  const safeCount = Math.max(1, Math.min(24, count))
  const baseMinor = Math.floor(remainingMinor / safeCount)
  const remainder = remainingMinor - baseMinor * safeCount
  const startMs = new Date(`${firstDateStr}T12:00:00.000Z`).getTime()
  return Array.from({ length: safeCount }, (_, idx) => {
    const minor = idx === safeCount - 1 ? baseMinor + remainder : baseMinor
    const dueIso = new Date(startMs + idx * intervalDays * 86_400_000).toISOString().slice(0, 10)
    return {
      amountMinor: minor,
      dueDate: dueIso,
    }
  })
}

export function OrderPaymentPanel({
  order,
  canEdit,
  locale,
  onUpdated,
}: {
  order: Order
  canEdit: boolean
  locale: string
  onUpdated: (updated: Order) => void
}) {
  const { t } = useI18n()
  const paidAmount =
    typeof order.paidAmount === 'number'
      ? order.paidAmount
      : order.status === 'paid'
        ? order.total
        : 0
  const remainingAmount = Math.max(0, order.total - paidAmount)
  const paymentStatus = resolveOrderPaymentStatus(order)
  const isOverdue = Boolean(
    order.dueDate &&
      paymentStatus !== 'paid' &&
      order.status !== 'cancelled' &&
      new Date(order.dueDate).getTime() < Date.now(),
  )

  const [amountMinor, setAmountMinor] = useState<number | null>(null)
  const [method, setMethod] = useState<OrderPaymentMethod>('cash')
  const [methodOpen, setMethodOpen] = useState(false)
  const [note, setNote] = useState('')
  const [dueDateInput, setDueDateInput] = useState('')
  const [instMode, setInstMode] = useState<'auto' | 'custom'>('auto')
  const [instCount, setInstCount] = useState('2')
  const [instInterval, setInstInterval] = useState('30')
  const [instFirstDate, setInstFirstDate] = useState('')
  const [drafts, setDrafts] = useState<DraftInstallment[]>([])
  const [showSchedule, setShowSchedule] = useState(false)
  const [confirmCashSwitch, setConfirmCashSwitch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isCredit = order.paymentCondition === 'credit'
  const isInvoiceActive = Boolean(
    order.invoiced &&
      order.invoiceStatus !== 'cancelled' &&
      order.invoiceStatus !== 'credited',
  )

  useEffect(() => {
    const defaultFirst = order.dueDate
      ? order.dueDate.slice(0, 10)
      : new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
    setAmountMinor(remainingAmount > 0 ? remainingAmount : null)
    setNote('')
    setError(null)
    setConfirmCashSwitch(false)
    if (order.paymentCondition !== 'credit') setShowSchedule(false)
    setDueDateInput(order.dueDate ? order.dueDate.slice(0, 10) : '')
    setInstFirstDate(defaultFirst)
    if (remainingAmount > 0) {
      setDrafts(buildAutoDrafts(remainingAmount, 2, defaultFirst, 30))
    } else {
      setDrafts([])
    }
  }, [order.id, order.total, paidAmount, order.dueDate, order.currency, remainingAmount])

  function applyAutoToDrafts() {
    const count = Number(instCount) || 2
    const interval = Number(instInterval) || 30
    if (!instFirstDate) return
    setDrafts(buildAutoDrafts(remainingAmount, count, instFirstDate, interval))
  }

  async function recordPayment(minorAmount: number) {
    if (busy || minorAmount <= 0 || minorAmount > remainingAmount) {
      setError(t('finance.invalidAmount'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.recordPayment(order.id, {
        amount: minorAmount,
        method,
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!amountMinor || amountMinor <= 0) {
      setError(t('finance.invalidAmount'))
      return
    }
    await recordPayment(amountMinor)
  }

  async function handleRemovePayment(paymentId: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.removePayment(order.id, paymentId)
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleRevertAllPayments() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.revertPayment(order.id)
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveInstallments(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const items = drafts
      .map((d) => ({
        amount: d.amountMinor,
        dueDate: d.dueDate ? new Date(`${d.dueDate}T23:59:59.000Z`).toISOString() : '',
      }))
      .filter((it) => Number.isFinite(it.amount) && it.amount > 0 && it.dueDate)
    const sum = items.reduce((s, it) => s + it.amount, 0)
    if (!items.length || sum > remainingAmount) {
      setError(t('finance.invalidAmount'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.scheduleInstallments(order.id, { items })
      onUpdated(updated)
      setShowSchedule(false)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleUpdateInstallmentDate(installmentId: string, nextDate: string) {
    if (!canEdit || busy || !nextDate) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.updateInstallment(order.id, installmentId, {
        dueDate: new Date(`${nextDate}T23:59:59.000Z`).toISOString(),
      })
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handlePayInstallment(installmentId: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.payInstallment(order.id, installmentId, { method })
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleClearInstallments() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.clearInstallments(order.id)
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveDueDate(nextDate: string) {
    setDueDateInput(nextDate)
    if (!canEdit || busy) return
    setBusy(true)
    setError(null)
    try {
      const iso = nextDate ? new Date(`${nextDate}T23:59:59.000Z`).toISOString() : null
      const updated = await api.finance.setDueDate(order.id, { dueDate: iso })
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function applyConditionChange(nextCondition: 'cash' | 'credit') {
    if (!canEdit || busy || (order.paymentCondition ?? 'cash') === nextCondition) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.finance.setDueDate(order.id, {
        dueDate: order.dueDate ?? null,
        paymentCondition: nextCondition,
      })
      setConfirmCashSwitch(false)
      if (nextCondition === 'cash') setShowSchedule(false)
      onUpdated(updated)
    } catch {
      setError(t('finance.saveError'))
    } finally {
      setBusy(false)
    }
  }

  function handleConditionSelect(nextCondition: 'cash' | 'credit') {
    if (
      nextCondition === 'cash' &&
      isCredit &&
      (order.installments?.length ?? 0) > 0
    ) {
      setConfirmCashSwitch(true)
      return
    }
    void applyConditionChange(nextCondition)
  }

  return (
    <section className="card ds-form no-print mn-payment-panel" style={{ maxWidth: '780px', gap: '0.85rem' }}>
      <style>{`.mn-pay-full-mobile, .mn-schedule-chevron, .mn-payment-short, .mn-condition-segments, .mn-method-trigger, .mn-method-sheet, .mn-history-date-mobile { display:none; }
@media screen and (max-width:640px) {
.mn-payment-panel { padding:.75rem !important; gap:.65rem !important; min-width:0; }
.mn-payment-panel h3 { font-size:.95rem !important; }
.mn-payment-panel .mn-history-date-desktop { display:none; }
.mn-payment-panel .mn-history-date-mobile { display:inline; }
.mn-payment-panel .mn-condition-select,.mn-payment-panel .mn-method-select { display:none !important; }
.mn-payment-panel .mn-method-trigger { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:40px; padding:.5rem; border:1px solid var(--color-border); border-radius:8px; background:var(--color-surface); color:var(--color-text); font-size:13px; }
.mn-payment-panel .mn-method-sheet { display:block; position:fixed; inset:0; z-index:10002; background:rgba(0,0,0,.55); }
.mn-method-sheet .mn-method-content { position:absolute; bottom:0; left:0; right:0; background:var(--color-surface); color:var(--color-text); border-radius:18px 18px 0 0; padding:1rem 1rem max(1rem,env(safe-area-inset-bottom)); display:grid; gap:.4rem; max-height:85dvh; overflow:auto; }
.mn-method-content button { display:flex; align-items:center; justify-content:space-between; min-height:44px; padding:.65rem; border:1px solid var(--color-border); border-radius:8px; background:var(--color-surface); color:var(--color-text); text-align:start; }
.mn-method-content button[aria-pressed="true"] { border-color:var(--color-primary); font-weight:700; }
.mn-payment-panel .mn-condition-segments { display:inline-flex; border:1px solid var(--color-border); border-radius:10px; padding:2px; gap:2px; }
.mn-condition-segments button { border:0; border-radius:7px; background:transparent; color:var(--color-text); font-size:12px; font-weight:650; padding:6px 9px; min-height:32px; cursor:pointer; }
.mn-condition-segments button[aria-pressed="true"] { background:var(--color-primary); color:#17191e; }
.mn-condition-segments button:disabled { opacity:.6; cursor:default; }
.mn-payment-panel .mn-payment-full { display:none; }
.mn-payment-panel .mn-payment-short { display:inline; }
.mn-payment-panel .mn-payment-summary,.mn-payment-panel .mn-payment-fields { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:.5rem !important; }
.mn-payment-summary > .card { padding:.55rem !important; min-width:0; }
.mn-payment-panel .mn-payment-summary > .card { border:0; box-shadow:none; background:transparent; padding:4px 0 !important; }
.mn-payment-panel .mn-payment-summary > .card:nth-child(3) { grid-column:1/-1; border-top:1px solid var(--color-border); padding-top:10px !important; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:8px; }
.mn-payment-panel .mn-payment-summary > .card:nth-child(3) strong { font-size:1rem; grid-column:1; }
.mn-payment-panel .mn-payment-summary > .card:nth-child(4) { grid-column:1/-1; }
.mn-payment-panel .mn-payment-summary .mn-pay-full-mobile { display:inline-flex; grid-column:2; grid-row:1/3; font-size:11px; padding:6px 8px; min-height:36px; }
.mn-payment-panel .mn-pay-full-desktop { display:none !important; }
.mn-payment-panel .mn-payment-actions { display:grid !important; gap:12px !important; }
.mn-payment-panel .mn-payment-actions > div > button { width:100%; }
.mn-payment-panel .mn-payment-actions > .mn-schedule-toggle { width:100%; justify-content:flex-start; border:0; border-top:1px solid var(--color-border); border-radius:0; background:transparent; box-shadow:none; padding:12px 0 !important; }
.mn-payment-panel .mn-schedule-chevron { display:inline; margin-left:auto; }

.mn-payment-summary small,.mn-payment-summary label { font-size:.72rem !important; }
.mn-payment-summary strong { font-size:clamp(.72rem,3.3vw,.95rem); overflow-wrap:anywhere; }
.mn-payment-summary input { min-width:0; max-width:100%; box-sizing:border-box; font-size:12px !important; }
.mn-payment-fields > .ds-field { min-width:0; }
.mn-payment-fields > .ds-field:last-child { grid-column:1/-1; }
.mn-payment-fields label { font-size:.8rem; }
.mn-payment-fields input,.mn-payment-fields select { min-width:0; width:100%; box-sizing:border-box; font-size:13px; }
}`}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Wallet size={18} />
          <span className="mn-payment-full">{t('finance.orderControlTitle')}</span><span className="mn-payment-short">{locale.startsWith('pt') ? 'Controle de pagamentos' : 'Control de pagos'}</span>
        </h3>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {canEdit && order.status !== 'cancelled' && !isInvoiceActive ? (
            <>
            <div className="mn-condition-segments" role="group" aria-label={t('finance.paymentCondition')}>
              {(['cash','credit'] as const).map(condition => <button key={condition} type="button" aria-pressed={(order.paymentCondition ?? 'cash') === condition} disabled={busy} onClick={() => handleConditionSelect(condition)}>{t(condition === 'cash' ? 'orders.paymentCash' : 'orders.paymentCredit')}</button>)}
            </div>
            <select className="mn-condition-select"
              aria-label={t('finance.paymentCondition')}
              value={order.paymentCondition ?? 'cash'}
              disabled={busy}
              onChange={(e) => handleConditionSelect(e.target.value as 'cash' | 'credit')}
              style={{
                padding: '0.3rem 0.6rem',
                borderRadius: '999px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text)',
                fontSize: 'var(--text-xs)',
                fontWeight: 650,
              }}
            >
              <option value="cash">{t('orders.paymentCash')}</option>
              <option value="credit">{t('orders.paymentCredit')}</option>
            </select>
            </>
          ) : (
            <span
              className="ds-badge"
              title={isInvoiceActive ? t('finance.conditionLockedByInvoice') : undefined}
            >
              {isCredit ? t('orders.paymentCredit') : t('orders.paymentCash')}
            </span>
          )}
          <OrderPaymentBadge paymentStatus={paymentStatus} isOverdue={isOverdue} />
          {canEdit && paymentStatus !== 'unpaid' && order.status !== 'cancelled' && (
            <Button
              type="button"
              className="secondary"
              disabled={busy}
              style={{ padding: '0.28rem 0.6rem', fontSize: 'var(--text-xs)', minHeight: '28px' }}
              onClick={() => void handleRevertAllPayments()}
            >
              <RotateCcw size={13} />
              {t('finance.revertPayment')}
            </Button>
          )}
        </div>
      </div>

      {confirmCashSwitch && (
        <div
          role="alert"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            fontSize: 'var(--text-sm)',
          }}
        >
          <span style={{ color: '#92400e', flex: '1 1 260px' }}>
            {t('finance.switchCashWarning').replace(
              '{{count}}',
              String(order.installments?.length ?? 0),
            )}
          </span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <Button
              type="button"
              className="secondary"
              style={COMPACT_BTN_STYLE}
              disabled={busy}
              onClick={() => setConfirmCashSwitch(false)}
            >
              {t('finance.keepCredit')}
            </Button>
            <Button
              type="button"
              style={COMPACT_BTN_STYLE}
              disabled={busy}
              onClick={() => void applyConditionChange('cash')}
            >
              {t('finance.confirmSwitchCash')}
            </Button>
          </div>
        </div>
      )}

      <div className="mn-payment-summary"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="card" style={{ padding: '0.7rem 0.85rem' }}>
          <small style={{ color: 'var(--color-text-secondary)' }}>{t('orders.total')}</small>
          <strong style={{ display: 'block', marginTop: '0.2rem' }}>
            {formatAmount(order.total, order.currency, locale)}
          </strong>
        </div>
        <div className="card" style={{ padding: '0.7rem 0.85rem' }}>
          <small style={{ color: 'var(--color-text-secondary)' }}>{t('finance.paidAmount')}</small>
          <strong style={{ display: 'block', marginTop: '0.2rem', color: 'var(--color-success, #15803d)' }}>
            {formatAmount(paidAmount, order.currency, locale)}
          </strong>
        </div>
        <div className="card" style={{ padding: '0.7rem 0.85rem' }}>
          <small style={{ color: 'var(--color-text-secondary)' }}>{t('finance.remainingAmount')}</small>
          <strong style={{ display: 'block', marginTop: '0.2rem' }}>
            {formatAmount(remainingAmount, order.currency, locale)}
          </strong>
          {canEdit && remainingAmount > 0 && order.status !== 'cancelled' && (
            <Button type="button" className="secondary mn-pay-full-mobile" disabled={busy} onClick={() => void recordPayment(remainingAmount)}>
              <CheckCircle2 size={14} />{t('finance.payFull')}
            </Button>
          )}
        </div>
        <div className="card" style={{ padding: '0.7rem 0.85rem' }}>
          <label
            htmlFor={`due-${order.id}`}
            style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}
          >
            {t('finance.dueDate')}
          </label>
          {canEdit && isCredit && order.status !== 'cancelled' ? (
            <input
              id={`due-${order.id}`}
              type="date"
              value={dueDateInput}
              disabled={busy}
              onChange={(e) => void handleSaveDueDate(e.target.value)}
              style={{
                marginTop: '0.2rem',
                width: '100%',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                padding: '0.22rem 0.45rem',
                fontSize: 'var(--text-sm)',
                background: 'var(--color-surface)',
                color: 'var(--color-text)',
              }}
            />
          ) : (
            <strong style={{ display: 'block', marginTop: '0.2rem' }}>
              {isCredit && order.dueDate
                ? new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(new Date(order.dueDate))
                : '—'}
            </strong>
          )}
        </div>
      </div>

      {canEdit && remainingAmount > 0 && order.status !== 'cancelled' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingTop: '0.45rem', borderTop: '1px solid var(--color-border)' }}>
          <form onSubmit={(e) => void handleFormSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div className="mn-payment-fields"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '0.6rem',
              }}
            >
              <div className="ds-field" style={{ margin: 0 }}>
                <label htmlFor={`pay-amount-${order.id}`}>{t('finance.amountToPay')}</label>
                <MoneyInput
                  id={`pay-amount-${order.id}`}
                  currency={order.currency}
                  valueMinor={amountMinor}
                  onChangeMinor={setAmountMinor}
                  allowEmpty
                  disabled={busy}
                />
              </div>
              <div className="ds-field" style={{ margin: 0 }}>
                <label htmlFor={`pay-method-${order.id}`}>{t('finance.method')}</label>
                <button type="button" className="mn-method-trigger" aria-haspopup="dialog" aria-expanded={methodOpen} disabled={busy} onClick={() => setMethodOpen(true)}>{t(`finance.method_${method}`)} <span aria-hidden="true">⌄</span></button>
                <select className="mn-method-select"
                  id={`pay-method-${order.id}`}
                  value={method}
                  onChange={(e) => setMethod(e.target.value as OrderPaymentMethod)}
                  disabled={busy}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {t(`finance.method_${m}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ds-field" style={{ margin: 0 }}>
                <label htmlFor={`pay-note-${order.id}`}>{t('finance.note')}</label>
                <input
                  id={`pay-note-${order.id}`}
                  type="text"
                  value={note}
                  placeholder={t('finance.notePlaceholder')}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={busy}
                />
              </div>
            </div>

            <div className="mn-payment-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <Button type="submit" disabled={busy} style={COMPACT_BTN_STYLE}>
                  {t('finance.recordPayment')}
                </Button>
                <Button
                  type="button"
                  className="secondary mn-pay-full-desktop"
                  disabled={busy}
                  style={COMPACT_BTN_STYLE}
                  onClick={() => void recordPayment(remainingAmount)}
                >
                  <CheckCircle2 size={14} />
                  {t('finance.payFull')}
                </Button>
              </div>
              {isCredit && (
                <Button
                  type="button"
                  className="quiet mn-schedule-toggle"
                  aria-expanded={showSchedule}
                  disabled={busy}
                  style={COMPACT_BTN_STYLE}
                  onClick={() => setShowSchedule((s) => !s)}
                >
                  <CalendarClock size={14} />
                  {t('finance.scheduleInstallments')}
                  <span className="mn-schedule-chevron" aria-hidden="true">{showSchedule ? '⌃' : '⌄'}</span>
                </Button>
              )}
            </div>
          </form>

          {isCredit && showSchedule && (
            <form
              className="mn-installment-schedule"
              onSubmit={(e) => void handleSaveInstallments(e)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                padding: '0.75rem',
                borderRadius: '12px',
                border: '1px dashed var(--color-border)',
              }}
            >
              <style>{`
@media (max-width: 767px) {
  .mn-installment-schedule { min-width:0; max-width:100%; box-sizing:border-box; padding:8px !important; }
  .mn-installment-schedule .ds-btn { font-size:12px !important; padding:5px 8px !important; min-height:34px !important; max-width:100%; white-space:normal; }
  .mn-installment-auto { grid-template-columns:minmax(0, .75fr) minmax(0, 1.25fr) !important; }
  .mn-installment-schedule .ds-field { min-width:0; }
  .mn-installment-schedule .ds-field label { font-size:12px; }
  .mn-installment-schedule input { width:100% !important; min-width:0 !important; max-width:100%; box-sizing:border-box; font-size:12px !important; padding:5px !important; }
  .mn-installment-row { grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto !important; gap:4px !important; }
  .mn-installment-row > small { grid-column:1/-1; }
  .mn-installment-row > * { min-width:0; max-width:100%; }
  .mn-installment-schedule .mn-installment-auto { padding:10px; border:1px solid var(--color-border); border-radius:10px; gap:10px 8px !important; }
  .mn-installment-schedule .ds-field label { display:block; font-weight:600; color:var(--color-text-secondary); margin-bottom:4px; }
  .mn-installment-schedule .mn-installment-auto input { border:1px solid var(--color-border); border-radius:8px; background:var(--color-surface, #fff); min-height:36px; }
  .mn-installment-schedule .mn-installment-auto > button { background:var(--color-text, #252936); color:var(--color-surface, #fff); border:1px solid var(--color-text, #252936); min-height:36px !important; }
  .mn-installment-row { padding:8px; border:1px solid var(--color-border); border-radius:10px; grid-template-columns:minmax(0,.85fr) minmax(0,1.35fr) !important; gap:6px !important; }
  .mn-installment-row > small { grid-column:1; grid-row:1; align-self:center; font-size:12px; color:var(--color-text-secondary); }
  .mn-installment-row > .ds-icon { grid-column:2; grid-row:1; justify-self:end; width:30px; height:30px; min-height:30px; padding:4px; }
  .mn-installment-row > input, .mn-installment-row > :not(small):not(button) { grid-row:2; }
  .mn-installment-row input[type=date] { font-size:11px !important; padding:4px !important; }
  .mn-installment-schedule > div:last-child { border-top:1px solid var(--color-border); padding-top:10px; }
  .mn-installment-schedule { border:0 !important; border-top:1px solid var(--color-border) !important; border-radius:0 !important; padding:12px 0 0 !important; }
  .mn-installment-schedule .mn-installment-auto { border:0; border-top:1px solid var(--color-border); border-radius:0; padding:12px 0; }
  .mn-installment-row { border:0; border-top:1px solid var(--color-border); border-radius:0; padding:8px 0; }
  .mn-installment-schedule .mn-installment-auto > button { background:transparent; color:var(--color-text, #252936); border:1px solid var(--color-border); box-shadow:none; }
  .mn-installment-schedule > div:first-of-type > div > button { background:transparent !important; color:var(--color-text, #252936) !important; border:0 !important; border-bottom:2px solid transparent !important; border-radius:0 !important; box-shadow:none !important; }
  .mn-installment-schedule > div:first-of-type > div > button:not(.secondary) { border-bottom-color:currentColor !important; font-weight:700; }
  .mn-installment-schedule > div:first-of-type > button { background:transparent !important; border:0 !important; box-shadow:none !important; color:var(--color-text, #252936) !important; }


}
`}</style>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <Button
                    type="button"
                    className={instMode === 'auto' ? '' : 'secondary'}
                    style={COMPACT_BTN_STYLE}
                    onClick={() => setInstMode('auto')}
                  >
                    {t('finance.modeAuto')}
                  </Button>
                  <Button
                    type="button"
                    className={instMode === 'custom' ? '' : 'secondary'}
                    style={COMPACT_BTN_STYLE}
                    onClick={() => setInstMode('custom')}
                  >
                    {t('finance.modeCustom')}
                  </Button>
                </div>
                <Button
                  type="button"
                  className="quiet"
                  style={COMPACT_BTN_STYLE}
                  disabled={busy || drafts.length >= 24}
                  onClick={() =>
                    setDrafts((prev) => [
                      ...prev,
                      {
                        amountMinor: 0,
                        dueDate:
                          prev[prev.length - 1]?.dueDate ??
                          instFirstDate ??
                          new Date().toISOString().slice(0, 10),
                      },
                    ])
                  }
                >
                  <Plus size={14} />
                  {t('finance.addInstallment')}
                </Button>
              </div>

              {instMode === 'auto' && (
                <div
                  className="mn-installment-auto"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: '0.55rem',
                    alignItems: 'end',
                  }}
                >
                  <div className="ds-field" style={{ margin: 0 }}>
                    <label htmlFor={`inst-count-${order.id}`}>{t('finance.installmentsCount')}</label>
                    <input
                      id={`inst-count-${order.id}`}
                      type="number"
                      min="1"
                      max="24"
                      value={instCount}
                      onChange={(e) => setInstCount(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                  <div className="ds-field" style={{ margin: 0 }}>
                    <label htmlFor={`inst-first-${order.id}`}>{t('finance.firstDueDate')}</label>
                    <input
                      id={`inst-first-${order.id}`}
                      type="date"
                      value={instFirstDate}
                      onChange={(e) => setInstFirstDate(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                  <div className="ds-field" style={{ margin: 0 }}>
                    <label htmlFor={`inst-interval-${order.id}`}>{t('finance.intervalDays')}</label>
                    <input
                      id={`inst-interval-${order.id}`}
                      type="number"
                      min="1"
                      max="365"
                      value={instInterval}
                      onChange={(e) => setInstInterval(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                  <Button
                    type="button"
                    className="secondary"
                    style={COMPACT_BTN_STYLE}
                    disabled={busy}
                    onClick={applyAutoToDrafts}
                  >
                    {t('finance.calculateInstallments')}
                  </Button>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {drafts.map((d, idx) => (
                  <div
                    key={idx}
                    className="mn-installment-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1fr 1fr auto',
                      gap: '0.5rem',
                      alignItems: 'center',
                    }}
                  >
                    <small style={{ fontWeight: 700, minWidth: '28px' }}>
                      {idx + 1}/{drafts.length}
                    </small>
                    <MoneyInput
                      currency={order.currency}
                      valueMinor={d.amountMinor}
                      onChangeMinor={(minor) =>
                        setDrafts((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, amountMinor: minor ?? 0 } : row)),
                        )
                      }
                      style={{
                        padding: '0.35rem 0.55rem',
                        borderRadius: '8px',
                        border: '1px solid var(--color-border)',
                        fontSize: 'var(--text-sm)',
                      }}
                    />
                    <input
                      type="date"
                      value={d.dueDate}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, dueDate: e.target.value } : row)),
                        )
                      }
                      style={{
                        padding: '0.35rem 0.55rem',
                        borderRadius: '8px',
                        border: '1px solid var(--color-border)',
                        fontSize: 'var(--text-sm)',
                      }}
                    />
                    {drafts.length > 1 && (
                      <button
                        type="button"
                        className="ds-icon"
                        aria-label={t('common.delete')}
                        onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem' }}>
                <Button
                  type="button"
                  className="quiet"
                  style={COMPACT_BTN_STYLE}
                  onClick={() => setShowSchedule(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={busy} style={COMPACT_BTN_STYLE}>
                  {t('finance.generateInstallments')}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {isCredit && (order.installments?.length ?? 0) > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingTop: '0.35rem', borderTop: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <small style={{ fontWeight: 650, color: 'var(--color-text-secondary)' }}>
              {t('finance.scheduledInstallments')}
            </small>
            {canEdit && order.status !== 'cancelled' && (
              <Button
                type="button"
                className="quiet"
                disabled={busy}
                style={{ padding: '0.2rem 0.5rem', fontSize: 'var(--text-xs)', minHeight: '26px' }}
                onClick={() => void handleClearInstallments()}
              >
                {t('finance.clearInstallments')}
              </Button>
            )}
          </div>
          {order.installments!.map((inst) => {
            const instOverdue =
              inst.status === 'pending' && new Date(inst.dueDate).getTime() < Date.now()
            return (
              <div
                key={inst.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <strong>
                    {inst.number}/{order.installments!.length}
                  </strong>
                  <strong>{formatAmount(inst.amount, order.currency, locale)}</strong>
                  {canEdit && inst.status === 'pending' && order.status !== 'cancelled' ? (
                    <input
                      type="date"
                      aria-label={`${t('finance.dueDate')} ${inst.number}`}
                      value={inst.dueDate.slice(0, 10)}
                      disabled={busy}
                      onChange={(e) => void handleUpdateInstallmentDate(inst.id, e.target.value)}
                      style={{
                        padding: '0.18rem 0.4rem',
                        borderRadius: '6px',
                        border: '1px solid var(--color-border)',
                        fontSize: 'var(--text-xs)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-text)',
                      }}
                    />
                  ) : (
                    <small style={{ color: 'var(--color-text-secondary)' }}>
                      {t('finance.dueDate')}:{' '}
                      {new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(
                        new Date(inst.dueDate),
                      )}
                    </small>
                  )}
                  <span
                    className={`ds-badge ${
                      inst.status === 'paid' ? 'active' : instOverdue ? 'suspended' : 'pending'
                    }`}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {t(
                      inst.status === 'paid'
                        ? 'finance.status_paid'
                        : instOverdue
                          ? 'finance.statusOverdue'
                          : 'finance.status_unpaid',
                    )}
                  </span>
                </div>
                {canEdit && inst.status === 'pending' && order.status !== 'cancelled' && (
                  <Button
                    type="button"
                    disabled={busy}
                    style={{ padding: '0.25rem 0.6rem', fontSize: 'var(--text-xs)', minHeight: '28px' }}
                    onClick={() => void handlePayInstallment(inst.id)}
                  >
                    {t('finance.collectInstallment')}
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {methodOpen && (
        <div className="mn-method-sheet" onClick={() => setMethodOpen(false)}>
          <div className="mn-method-content" role="dialog" aria-modal="true" aria-label={t('finance.method')} onClick={e => e.stopPropagation()} onKeyDown={e => { if(e.key === 'Escape') setMethodOpen(false) }}>
            <strong>{t('finance.method')}</strong>
            {PAYMENT_METHODS.map(m => <button key={m} type="button" aria-pressed={method === m} onClick={() => { setMethod(m); setMethodOpen(false) }}>{t(`finance.method_${m}`)}{method === m && <CheckCircle2 size={18}/>}</button>)}
            <button type="button" onClick={() => setMethodOpen(false)}>{t('common.cancel')}</button>
          </div>
        </div>
      )}
      {error && <p role="alert" style={{ margin: 0 }}>{error}</p>}

      {(order.payments?.length ?? 0) > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingTop: '0.35rem', borderTop: '1px solid var(--color-border)' }}>
          <small style={{ fontWeight: 650, color: 'var(--color-text-secondary)' }}>
            {t('finance.paymentHistory')}
          </small>
          {order.payments!.map((p) => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.65rem',
                borderRadius: '10px',
                border: '1px solid var(--color-border)',
                fontSize: 'var(--text-sm)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                <strong>{formatAmount(p.amount, order.currency, locale)}</strong>
                <span className="ds-badge">{t(`finance.method_${p.method}`)}</span>
                <small style={{ color: 'var(--color-text-secondary)' }}>
                  <span className="mn-history-date-desktop">{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(p.recordedAt))}</span>
                  <span className="mn-history-date-mobile">{new Intl.DateTimeFormat(locale, { day:'numeric', month:'short', ...(new Date(p.recordedAt).getFullYear() !== new Date().getFullYear() ? {year:'2-digit' as const} : {}) }).format(new Date(p.recordedAt))} · {new Intl.DateTimeFormat(locale, {hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(new Date(p.recordedAt))}</span>
                </small>
                {p.note && <small style={{ color: 'var(--color-text-secondary)' }}>· {p.note}</small>}
              </div>
              {canEdit && order.status !== 'cancelled' && (
                <Button
                  type="button"
                  className="quiet"
                  disabled={busy}
                  style={{ padding: '0.25rem 0.55rem', fontSize: 'var(--text-xs)', minHeight: '28px' }}
                  onClick={() => void handleRemovePayment(p.id)}
                >
                  <Trash2 size={14} />
                  {t('finance.removePayment')}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
