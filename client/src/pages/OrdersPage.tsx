import { useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Search, FileCheck2, FileX2, Printer, ShoppingBag, XCircle, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, DataTable } from '../components/ui/System'
import {
  OrderPaymentBadge,
  OrderStatusBadge,
  OrderTracker,
  resolveOrderPaymentStatus,
} from '../components/orders/OrderTracker'
import { OrderPaymentPanel } from '../components/orders/OrderPaymentPanel'
import { OrderTicket } from '../components/orders/OrderTicket'
import { formatAmount } from '../../../shared/monetary'
import type { Company, Currency, Customer, Order } from '../../../shared/types'

const FLOW_STATUSES: Array<Order['status']> = ['pending', 'paid', 'shipped', 'delivered']
const DELIVERY_FLOW_STATUSES: Array<Order['status']> = ['pending', 'shipped', 'delivered']

type PaymentFilter = 'all' | 'unpaid' | 'partial' | 'overdue' | 'paid'
type InvoiceFilter = 'all' | 'invoiced' | 'not_invoiced'
type StatusFilter = 'all' | Order['status']

function getOrderFinanceSnapshot(order: Order) {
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
  return { paidAmount, remainingAmount, paymentStatus, isOverdue }
}

export default function OrdersPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const orderId = params.get('order')
  const customerId = params.get('customer')
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Order[]>()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [company, setCompany] = useState<
    (Pick<Company, 'name' | 'legalName' | 'taxId' | 'address' | 'phone'> & {
      currency?: Currency
    }) | null
  >(null)
  const [selected, setSelected] = useState<Order | null>(null)
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null)
  const [showCancelInvoice, setShowCancelInvoice] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [hasFinanceModule, setHasFinanceModule] = useState(false)
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [mobileQuery, setMobileQuery] = useState('')
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all')
  const [invoiceFilter, setInvoiceFilter] = useState<InvoiceFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const canEdit = hasPermission('orders.edit')
  const canCancel = hasPermission('orders.cancel')
  const canViewFinance = hasFinanceModule && hasPermission('finance.view')
  const canEditFinance = hasFinanceModule && hasPermission('finance.edit')

  useEffect(() => {
    Promise.all([
      api.orders.list(),
      hasPermission('customers.view')
        ? api.customers.list().catch(() => [] as Customer[])
        : Promise.resolve([]),
      user?.companyId && (hasPermission('companies.view') || hasPermission('settings.view'))
        ? api.companies.get(user.companyId).catch(() => null)
        : Promise.resolve(null),
      user?.companyId
        ? api.companies.branding(user.companyId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([list, custList, comp, branding]) => {
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        setRows(list)
        setCustomers(custList)
        setHasFinanceModule(Boolean(branding?.modules?.includes('finance')))
        if (comp) {
          setCompany({
            name: comp.name,
            legalName: comp.legalName,
            taxId: comp.taxId,
            address: comp.address,
            phone: comp.phone,
            currency: comp.currency,
          })
        }
      })
      .catch(() => setFailed(true))
  }, [user?.companyId, hasPermission])

  useEffect(() => {
    if (orderId && rows) setSelected(rows.find(o => o.id === orderId && (!customerId || o.customerId === customerId)) ?? null)
  }, [orderId, customerId, rows])

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'
  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))

  const formatMobileDate = (iso: string) => {
    const date = new Date(iso)
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' as const } : {}) }).format(date)
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
    return day + ' · ' + time
  }

  const summary = useMemo(() => {
    const counts = { unpaid: 0, partial: 0, paid: 0, overdue: 0 }
    let totalSales = 0
    let totalReceived = 0
    let totalPending = 0
    let totalOverdue = 0
    let currency: Currency = company?.currency ?? 'PYG'

    for (const order of rows ?? []) {
      currency = order.currency
      if (order.status === 'cancelled') continue
      const fin = getOrderFinanceSnapshot(order)
      totalSales += order.total
      totalReceived += fin.paidAmount
      totalPending += fin.remainingAmount
      if (fin.isOverdue) {
        totalOverdue += fin.remainingAmount
        counts.overdue += 1
      }
      counts[fin.paymentStatus] += 1
    }

    return { currency, totalSales, totalReceived, totalPending, totalOverdue, counts }
  }, [rows, company?.currency])

  const filteredRows = useMemo(() => {
    if (!rows) return []
    const customersById = new Map(customers.map((c) => [c.id, c.name]))
    return rows
      .filter((o) => {
        const fin = getOrderFinanceSnapshot(o)
        if (paymentFilter !== 'all') {
          if (o.status === 'cancelled') return false
          if (paymentFilter === 'overdue' && !fin.isOverdue) return false
          if (paymentFilter !== 'overdue' && fin.paymentStatus !== paymentFilter) return false
        }
        if (invoiceFilter === 'invoiced' && !o.invoiced) return false
        if (invoiceFilter === 'not_invoiced' && o.invoiced) return false
        if (statusFilter !== 'all') {
        if (statusFilter === 'pending') {
          if (o.status !== 'pending' && o.status !== 'paid') return false
        } else if (o.status !== statusFilter) {
          return false
        }
      }
        return true
      })
      .map((o) => ({
        ...o,
        customerName: customersById.get(o.customerId) ?? '',
      }))
  }, [rows, paymentFilter, invoiceFilter, statusFilter, customers])

  async function updateStatus(order: Order, nextStatus: Order['status']) {
    if (busy || order.status === nextStatus) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.orders.setStatus(order.id, nextStatus)
      setRows((prev) => prev?.map((o) => (o.id === updated.id ? updated : o)))
      setSelected(updated)
    } catch {
      setError(t('orders.loadError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleInvoice(order: Order) {
    const canReissue =
      order.invoiceStatus === 'cancelled' || order.invoiceStatus === 'credited'
    if (busy || (order.invoiced && !canReissue) || order.status === 'cancelled') return
    setBusy(true)
    setError(null)
    try {
      const paymentCondition = order.paymentCondition === 'credit' ? 'credit' : 'cash'
      const dueDate = paymentCondition === 'credit' ? order.dueDate : undefined
      const updated = await api.orders.invoice(order.id, { paymentCondition, dueDate })
      setRows((prev) => prev?.map((o) => (o.id === updated.id ? updated : o)))
      setSelected(updated)
    } catch {
      setError(t('orders.loadError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleCancelInvoice(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || busy || cancelReason.trim().length < 5) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.orders.cancelInvoice(selected.id, {
        reason: cancelReason.trim(),
        mode: 'auto',
      })
      setRows((prev) => prev?.map((o) => (o.id === updated.id ? updated : o)))
      setSelected(updated)
      setShowCancelInvoice(false)
      setCancelReason('')
    } catch {
      setError(t('orders.loadError'))
    } finally {
      setBusy(false)
    }
  }

  if (selected) {
    const customer = customers.find((c) => c.id === selected.customerId)
    const isInvoiceActive = Boolean(
      selected.invoiced &&
        selected.invoiceStatus !== 'cancelled' &&
        selected.invoiceStatus !== 'credited',
    )
    const within48h = selected.invoicedAt
      ? Date.now() - new Date(selected.invoicedAt).getTime() <= 48 * 3_600_000
      : true

    return (
      <section className="dashboard-page">
        <style>{`
          @media screen and (max-width:767px) {
            .mn-order-back-label { display:none; }
            .mn-ticket-actions { border-top:1px solid var(--color-border); padding-top:10px; justify-content:flex-end; }
            .mn-ticket-actions > small { width:100%; text-align:right; color:var(--color-text-secondary); }
            .mn-ticket-actions > button { flex:1; font-size:12px; }
          }
        `}</style>
        {cancelOrderId === selected.id && (
          <dialog open className="ds-dialog" aria-labelledby="mn-cancel-title" aria-modal="true" style={{ position:'fixed', inset:0, margin:'auto', width:'calc(100% - 32px)', maxWidth:380, boxSizing:'border-box', zIndex:10001, boxShadow:'0 0 0 100vmax rgba(0,0,0,.55)' }} onKeyDown={(e) => { if (e.key === 'Escape') setCancelOrderId(null) }}>
            <div className="ds-form" style={{ gap:'.85rem' }}>
              <h3 id="mn-cancel-title" style={{ margin:0 }}>{language.startsWith('pt') ? 'Cancelar pedido?' : '¿Cancelar pedido?'}</h3>
              <p style={{ margin:0 }}>{language.startsWith('pt') ? 'Confirme se deseja cancelar este pedido.' : 'Confirme si desea cancelar este pedido.'}</p>
              <div className="ds-form-actions" style={{ display:'flex', flexDirection:'column', gap:'.5rem' }}>
                <Button className="danger" disabled={busy} onClick={() => { setCancelOrderId(null); void updateStatus(selected, 'cancelled') }}>{language.startsWith('pt') ? 'Confirmar cancelamento' : 'Confirmar cancelación'}</Button>
                <Button className="secondary" onClick={() => setCancelOrderId(null)}>{language.startsWith('pt') ? 'Voltar' : 'Volver'}</Button>
              </div>
            </div>
          </dialog>
        )}
        <div className="ds-page-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Button
              className="quiet"
              aria-label={t('orders.backToList')}
              onClick={() => {
                if (customerId) navigate('/customers?customer=' + encodeURIComponent(customerId))
                else if (orderId) navigate('/orders')
                setSelected(null)
                setShowCancelInvoice(false)
              }}
            >
              <ArrowLeft size={16} />
              <span className="mn-order-back-label">{t('orders.backToList')}</span>
            </Button>
            <h1 style={{ margin: 0 }}>#{selected.id.slice(0, 8).toUpperCase()}</h1>
          </div>

        </div>

        <div className="ds-form" style={{ gap: '1rem' }}>
          {showCancelInvoice && isInvoiceActive && (
            <form
              className="card ds-form no-print"
              style={{ maxWidth: '780px', gap: '0.65rem', borderColor: '#fecaca' }}
              onSubmit={(e) => void handleCancelInvoice(e)}
            >
              <strong style={{ color: '#b91c1c' }}>
                {t(within48h ? 'orders.cancelInvoiceAction' : 'orders.issueCreditNoteAction')}
              </strong>
              <small style={{ color: 'var(--color-text-secondary)' }}>
                {t(within48h ? 'orders.cancelInvoiceRule48h' : 'orders.cancelInvoiceRuleCreditNote')}
              </small>
              <div className="ds-field" style={{ margin: 0 }}>
                <label htmlFor="cancel-inv-reason">{t('orders.cancelInvoiceReason')}</label>
                <input
                  id="cancel-inv-reason"
                  type="text"
                  required
                  minLength={5}
                  value={cancelReason}
                  placeholder={t('orders.cancelInvoiceReasonPlaceholder')}
                  onChange={(e) => setCancelReason(e.target.value)}
                  disabled={busy}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <Button type="button" className="quiet" onClick={() => setShowCancelInvoice(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" className="danger" disabled={busy || cancelReason.trim().length < 5}>
                  {t(within48h ? 'orders.cancelInvoiceAction' : 'orders.issueCreditNoteAction')}
                </Button>
              </div>
            </form>
          )}
          <section className="card ds-form no-print mn-order-progress" style={{ maxWidth: '780px' }}>
<style>{`.mn-mobile-cancel { display:none; }
@media screen and (max-width:640px) {
.mn-order-progress .mn-status-heading { display:flex; align-items:center; justify-content:space-between; gap:.5rem; }
.mn-order-progress .mn-mobile-cancel { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border:0; background:transparent; color:var(--color-danger,#b91c1c); cursor:pointer; }
.mn-order-progress .mn-mobile-cancel:disabled { opacity:.5; }
.mn-order-progress .mn-desktop-cancel { display:none !important; }
.mn-order-progress { padding:.75rem !important; gap:.65rem !important; }
.mn-order-progress h3 { font-size:.95rem; }
.mn-order-progress .order-tracker { display:flex !important; flex-direction:row !important; align-items:flex-start; gap:0 !important; padding:0 !important; }
.mn-order-progress .order-step { display:flex !important; flex:1; min-width:0; flex-direction:column !important; align-items:center; position:relative; gap:.3rem !important; }
.mn-order-progress .order-step { background:transparent !important; border:0 !important; box-shadow:none !important; padding:0 !important; border-radius:0 !important; margin:0 !important; }
.mn-order-progress .order-step::before { content:none !important; }
.mn-order-progress .order-step:not(:last-child)::after { content:""; position:absolute; top:17px; left:calc(50% + 17px); width:calc(100% - 34px); height:2px; background:var(--color-border); }
.mn-order-progress .order-step.is-done::after { background:var(--color-primary); }
.mn-order-progress .order-step-icon { width:34px !important; height:34px !important; border-radius:50% !important; display:grid; place-items:center; position:relative; z-index:1; }
.mn-order-progress .order-step.is-active .order-step-icon { background:var(--color-primary) !important; color:#17191e !important; }
.mn-order-progress .order-step-label { font-size:10px !important; text-align:center; line-height:1.2; }
.mn-order-progress .mn-status-actions { gap:.3rem !important; }
.mn-order-progress .mn-status-actions button { font-size:11px !important; padding:.35rem .5rem !important; min-height:34px; width:auto !important; }
.mn-order-progress .mn-status-actions button.danger { margin-inline-start:auto; }
}`}</style>
            <h3 style={{ margin: 0 }}>{t('orders.timeline')}</h3>
            <OrderTracker status={selected.status} paymentCondition={selected.paymentCondition} />
            {canEdit && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="mn-status-heading">
                <small style={{ fontWeight: 650, color: 'var(--color-text-secondary)' }}>
                  {t('orders.changeStatus')}
                </small>
                {canCancel && !isInvoiceActive && selected.status !== 'cancelled' && selected.status !== 'delivered' && (
                  <button type="button" className="mn-mobile-cancel" disabled={busy}
                    aria-label={language.startsWith('pt') ? 'Cancelar pedido' : 'Cancelar pedido'}
                    title="Cancelar pedido"
                    onClick={() => setCancelOrderId(selected.id)}>
                    <XCircle size={21} />
                  </button>
                )}
                </div>
                <div className="mn-status-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {(canViewFinance ? DELIVERY_FLOW_STATUSES : FLOW_STATUSES).map((st) => {
                    const isActive =
                      canViewFinance && st === 'pending'
                        ? selected.status === 'pending' || selected.status === 'paid'
                        : selected.status === st
                    const labelKey =
                      canViewFinance && st === 'pending'
                        ? 'orders.delivery_preparing'
                        : `orders.status_${st}`
                    return (
                      <Button
                        key={st}
                        className={isActive ? '' : 'secondary'}
                        disabled={busy || isActive}
                        onClick={() => void updateStatus(selected, st)}
                      >
                        {t(labelKey)}
                      </Button>
                    )
                  })}
                  {canCancel && !isInvoiceActive && selected.status !== 'cancelled' && selected.status !== 'delivered' && (
                    <Button
                      className="danger mn-desktop-cancel"
                      disabled={busy}
                      onClick={() => void updateStatus(selected, 'cancelled')}
                    >
                      {t('orders.status_cancelled')}
                    </Button>
                  )}
                </div>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </section>

          {canViewFinance && (
            <OrderPaymentPanel
              order={selected}
              canEdit={canEditFinance}
              locale={locale}
              onUpdated={(updated) => {
                setRows((prev) => prev?.map((o) => (o.id === updated.id ? updated : o)))
                setSelected(updated)
              }}
            />
          )}

          <OrderTicket
            order={selected}
            customer={customer}
            company={company}
            locale={locale}
            formattedDate={formatDate(selected.createdAt)}
          />
          <div className="no-print mn-ticket-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button className="secondary" onClick={() => window.print()}>
              <Printer size={16} />
              {t(selected.invoiced ? 'orders.printInvoice' : 'orders.printTicket')}
            </Button>
            {canCancel && isInvoiceActive && (
              <Button
                className="danger"
                disabled={busy}
                onClick={() => setShowCancelInvoice((v) => !v)}
              >
                <FileX2 size={16} />
                {t(within48h ? 'orders.cancelInvoiceAction' : 'orders.issueCreditNoteAction')}
              </Button>
            )}
            {canEdit && !isInvoiceActive && selected.status !== 'cancelled' && (
              <>
                <small>{t(selected.paymentCondition === 'credit' ? 'orders.paymentCredit' : 'orders.paymentCash')}</small>
                <Button disabled={busy} onClick={() => void handleInvoice(selected)}>
                  <FileCheck2 size={16} />
                  {t(selected.invoiced ? 'orders.reissueInvoiceAction' : 'orders.invoiceAction')}
                </Button>
              </>
            )}
          </div>
        </div>
      </section>
    )
  }

  const paymentTabs: Array<{ key: PaymentFilter; label: string }> = [
    { key: 'all', label: t('finance.filterAll') },
    { key: 'unpaid', label: `${t('finance.status_unpaid')} (${summary.counts.unpaid})` },
    { key: 'partial', label: `${t('finance.status_partial')} (${summary.counts.partial})` },
    { key: 'overdue', label: `${t('finance.statusOverdue')} (${summary.counts.overdue})` },
    { key: 'paid', label: `${t('finance.status_paid')} (${summary.counts.paid})` },
  ]

  return (
    <section className="dashboard-page mn-orders">
      <style>{`
.mn-mobile-orders, .mn-mobile-filterbar { display:none; }
@media(max-width:640px){
.mn-orders .mn-order-summary { display:none !important; }
.mn-orders .mn-order-summary .card { padding:.45rem .6rem !important; min-width:0; box-shadow:none !important; }
.mn-orders .mn-order-summary strong { font-size:clamp(.75rem,3.5vw,1rem) !important; overflow-wrap:anywhere; }
.mn-orders .mn-order-summary small { font-size:.72rem !important; }
.mn-orders .mn-order-filters { gap:.5rem !important; }
.mn-orders .mn-order-filters button { font-size:12px !important; padding:.4rem .55rem !important; min-height:34px; }
.mn-orders .mn-mobile-filterbar { display:flex; gap:.5rem; align-items:center; }
.mn-orders .mn-mobile-filterbar .ds-search { flex:1; min-width:0; }
.mn-orders .mn-mobile-filterbar button { flex-shrink:0; padding:.5rem; }
.mn-orders .mn-order-filters { display:grid !important; min-width:0; }
.mn-orders .mn-payment-tabs { flex-wrap:nowrap !important; overflow-x:auto; max-width:100%; gap:.2rem !important; }
.mn-orders .mn-payment-tabs button { flex-shrink:0; white-space:nowrap; background:transparent !important; color:var(--color-text-secondary) !important; border:0 !important; border-bottom:2px solid transparent !important; border-radius:0 !important; box-shadow:none !important; }
.mn-orders .mn-payment-tabs button[aria-pressed="true"] { color:var(--color-text) !important; border-bottom-color:#eab308 !important; font-weight:700; }
.mn-orders .mn-extra-filters { display:none !important; }
.mn-orders .mn-extra-filters.is-open { display:grid !important; grid-template-columns:repeat(2,minmax(0,1fr)); width:100%; }
.mn-orders .mn-order-filters select { min-width:0; width:100%; font-size:12px !important; }
.mn-orders .mn-desktop-orders { display:none; }
.mn-orders .mn-mobile-orders { display:grid; gap:.5rem; }
.mn-orders .mn-order-card { display:grid; gap:.45rem; padding:.75rem; text-align:start; width:100%; min-width:0; color:var(--color-text); cursor:pointer; }
.mn-orders .mn-order-line { display:flex; align-items:center; justify-content:space-between; gap:.5rem; flex-wrap:wrap; }
.mn-orders .mn-order-card small { color:var(--color-text-secondary); font-size:.75rem; }
.mn-orders .mn-order-card strong { overflow-wrap:anywhere; }
.mn-orders .mn-order-price { font-size:1.125rem; font-weight:750; }
.mn-orders .mn-order-heading { flex-wrap:nowrap; gap:.35rem; }
.mn-orders .mn-order-heading .ds-name { flex-shrink:0; }
.mn-orders .mn-order-heading > svg { flex-shrink:0; margin-inline-start:auto; }
.mn-orders .mn-order-card .mn-order-date { font-size:10px; line-height:1.25; font-weight:400; min-width:0; }
.mn-orders .mn-order-badges { display:flex; flex-wrap:wrap; gap:.35rem; }
.mn-orders .mn-order-badges { gap:.25rem; }
.mn-orders .mn-order-badges > * { font-size:10px !important; padding:3px 6px !important; line-height:1.3 !important; min-height:0 !important; white-space:nowrap; }
}
`}</style>
      <div className="ds-page-head">
        <h1>{t('orders.title')}</h1>
      </div>

      {failed ? (
        <p role="alert">{t('orders.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <>
          {canViewFinance && (
            <div className="mn-order-summary"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="card" style={{ padding: '0.8rem 1rem' }}>
                <small style={{ display: 'block', color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)', marginBottom: '0.25rem' }}>
                  {t('finance.totalSales')}
                </small>
                <strong style={{ fontSize: '1.15rem' }}>
                  {formatAmount(summary.totalSales, summary.currency, locale)}
                </strong>
              </div>
              <div className="card" style={{ padding: '0.8rem 1rem' }}>
                <small style={{ display: 'block', color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)', marginBottom: '0.25rem' }}>
                  {t('finance.totalReceived')}
                </small>
                <strong style={{ fontSize: '1.15rem', color: 'var(--color-success, #15803d)' }}>
                  {formatAmount(summary.totalReceived, summary.currency, locale)}
                </strong>
              </div>
              <div className="card" style={{ padding: '0.8rem 1rem' }}>
                <small style={{ display: 'block', color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)', marginBottom: '0.25rem' }}>
                  {t('finance.totalPending')}
                </small>
                <strong style={{ fontSize: '1.15rem' }}>
                  {formatAmount(summary.totalPending, summary.currency, locale)}
                </strong>
              </div>
              <div className="card" style={{ padding: '0.8rem 1rem' }}>
                <small style={{ display: 'block', color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)', marginBottom: '0.25rem' }}>
                  {t('finance.totalOverdue')}
                </small>
                <strong style={{ fontSize: '1.15rem', color: summary.totalOverdue > 0 ? '#b91c1c' : undefined }}>
                  {formatAmount(summary.totalOverdue, summary.currency, locale)}
                </strong>
              </div>
            </div>
          )}

          <div className="mn-mobile-filterbar">
            <label className="ds-search"><Search size={18}/><input type="search" aria-label={t('common.search')} placeholder={t('common.search')} value={mobileQuery} onChange={(e)=>setMobileQuery(e.target.value)}/></label>
            <Button className="secondary" aria-label={t('orders.allStatuses') + ' / ' + t('orders.allInvoices')} aria-expanded={showMobileFilters} onClick={() => setShowMobileFilters(v => !v)}><SlidersHorizontal size={18}/>{(invoiceFilter !== 'all' || statusFilter !== 'all') && <span>•</span>}</Button>
          </div>
          <div className="mn-order-filters"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.65rem',
              flexWrap: 'wrap',
            }}
          >
            <div className="mn-payment-tabs" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {paymentTabs.map((tab) => (
                <Button
                  key={tab.key}
                  aria-pressed={paymentFilter === tab.key}
                  className={paymentFilter === tab.key ? '' : 'secondary'}
                  style={{ padding: '0.42rem 0.78rem', fontSize: 'var(--text-sm)' }}
                  onClick={() => setPaymentFilter(tab.key)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
            <div className={`mn-extra-filters${showMobileFilters ? ' is-open' : ''}`} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                aria-label={t('orders.invoiceNumber')}
                value={invoiceFilter}
                onChange={(e) => setInvoiceFilter(e.target.value as InvoiceFilter)}
                style={{
                  padding: '0.42rem 0.7rem',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <option value="all">{t('orders.allInvoices')}</option>
                <option value="invoiced">{t('orders.onlyInvoiced')}</option>
                <option value="not_invoiced">{t('orders.onlyNotInvoiced')}</option>
              </select>
              <select
                aria-label={t('orders.status')}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                style={{
                  padding: '0.42rem 0.7rem',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <option value="all">{t('orders.allStatuses')}</option>
                {DELIVERY_FLOW_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(st === 'pending' ? 'orders.delivery_preparing' : `orders.status_${st}`)}
                  </option>
                ))}
                <option value="cancelled">{t('orders.status_cancelled')}</option>
              </select>
            </div>
          </div>

          <div className="mn-desktop-orders"><DataTable
            rows={filteredRows}
            columns={[
              [
                'orders.channel',
                (o) => (
                  <div style={{ display: 'grid', gap: '0.15rem' }}>
                    <strong className="ds-name" style={{ whiteSpace: 'nowrap' }}>
                      <ShoppingBag size={15} />
                      #{o.id.slice(0, 8).toUpperCase()}
                    </strong>
                    <small style={{ color: 'var(--color-text-secondary)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                      {formatDate(o.createdAt)}
                    </small>
                  </div>
                ),
              ],
              ['customers.name', (o) => o.customerName || '—'],
              [
                'orders.total',
                (o) => {
                  const fin = getOrderFinanceSnapshot(o)
                  return (
                    <div>
                      <strong style={{ whiteSpace: 'nowrap' }}>{formatAmount(o.total, o.currency, locale)}</strong>
                      {canViewFinance && fin.paidAmount > 0 && fin.remainingAmount > 0 && (
                        <small style={{ display: 'block', color: 'var(--color-text-secondary)', fontSize: '0.72rem' }}>
                          {t('finance.remainingAmount')}: {formatAmount(fin.remainingAmount, o.currency, locale)}
                        </small>
                      )}
                    </div>
                  )
                },
              ],
              [
                'orders.status',
                (o) => {
                  const fin = getOrderFinanceSnapshot(o)
                  return (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', alignItems: 'center' }}>
                      <OrderStatusBadge status={o.status} />
                      <OrderPaymentBadge paymentStatus={fin.paymentStatus} isOverdue={fin.isOverdue} />
                      <span className={`ds-badge ${o.invoiced ? 'active' : 'pending'}`}>
                        {o.invoiced
                          ? `${o.invoiceNumber || t('orders.invoiced')} · ${
                              o.paymentCondition === 'credit'
                                ? t('orders.paymentCredit')
                                : t('orders.paymentCash')
                            }`
                          : t('orders.notInvoiced')}
                      </span>
                    </div>
                  )
                },
              ],
            ]}
            onView={(o) => setSelected(o)}
          /></div>
          <div className="mn-mobile-orders">

            {filteredRows.filter(o => [o.id,o.customerName,o.invoiceNumber,formatAmount(o.total,o.currency,locale),formatDate(o.createdAt)].some(v=>String(v ?? '').toLowerCase().includes(mobileQuery.trim().toLowerCase()))).map(o=>{
              const fin=getOrderFinanceSnapshot(o)
              return <button type="button" className="card mn-order-card" key={o.id} onClick={()=>setSelected(o)}>
                <div className="mn-order-line mn-order-heading"><strong className="ds-name"><ShoppingBag size={16}/>#{o.id.slice(0,8).toUpperCase()}</strong><small className="mn-order-date">{formatMobileDate(o.createdAt)}</small><ChevronRight size={18}/></div>
                <strong>{o.customerName || '—'}</strong>
                <div className="mn-order-line"><strong className="mn-order-price">{formatAmount(o.total,o.currency,locale)}</strong></div>
                {canViewFinance && fin.paidAmount>0 && fin.remainingAmount>0 && <small>{t('finance.remainingAmount')}: {formatAmount(fin.remainingAmount,o.currency,locale)}</small>}
                <div className="mn-order-badges"><OrderStatusBadge status={o.status}/><OrderPaymentBadge paymentStatus={fin.paymentStatus} isOverdue={fin.isOverdue}/><span className={`ds-badge ${o.invoiced?'active':'pending'}`}>{o.invoiced ? `${o.invoiceNumber || t('orders.invoiced')} · ${t(o.paymentCondition==='credit'?'orders.paymentCredit':'orders.paymentCash')}` : t('orders.notInvoiced')}</span></div>
              </button>
            })}
          </div>
        </>
      )}
    </section>
  )
}
