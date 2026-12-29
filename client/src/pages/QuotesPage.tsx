import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, DataTable } from '../components/ui/System'
import { formatAmount } from '../../../shared/monetary'
import type { Company, Currency, Customer, Quote } from '../../../shared/types'

export default function QuotesPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Quote[]>()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [company, setCompany] = useState<
    (Pick<Company, 'name' | 'legalName' | 'taxId' | 'address' | 'phone' | 'currency'>) | null
  >(null)
  const [selected, setSelected] = useState<Quote | null>(null)
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = hasPermission('quotes.create')
  const canEdit = hasPermission('quotes.edit')
  const canDelete = hasPermission('quotes.delete')
  const canConvert = hasPermission('orders.create')
  const locale = language === 'es' ? 'es-PY' : 'pt-BR'
  const currency: Currency = company?.currency ?? 'PYG'

  useEffect(() => {
    Promise.all([
      api.quotes.list(),
      hasPermission('customers.view')
        ? api.customers.list().catch(() => [] as Customer[])
        : Promise.resolve([]),
      user?.companyId && (hasPermission('companies.view') || hasPermission('settings.view'))
        ? api.companies.get(user.companyId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([quoteList, customerList, comp]) => {
        quoteList.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        setRows(quoteList)
        setCustomers(customerList)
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
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  const customerOf = (id: string) => customers.find((c) => c.id === id)
  const customerName = (id: string) => customerOf(id)?.name ?? id
  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(new Date(iso))

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    try {
      const created = await api.quotes.create({
        customerId: String(form.get('customerId')),
      })
      setRows((prev) => (prev ? [created, ...prev] : [created]))
      setCreating(false)
    } catch {
      setCreateError(t('quotes.saveError'))
    } finally {
      setBusy(false)
    }
  }

  function buildShareText(quote: Quote, cust?: Customer) {
    const lines = [
      `${t('quotes.docTitle')} #${quote.id.slice(0, 8).toUpperCase()} - ${company?.name ?? t('app.name')}`,
      `${t('customers.name')}: ${cust?.name ?? '—'}`,
      `${t('quotes.validUntil')}: ${formatDate(quote.validUntil)}`,
      '',
      ...quote.items.map(
        (it) => `- ${it.quantity}x ${it.name}: ${formatAmount(it.total, currency, locale)}`,
      ),
      '',
      `${t('orders.total')}: ${formatAmount(quote.total, currency, locale)}`,
    ]
    return lines.join('\n')
  }

  async function handleSendEmail(quote: Quote) {
    const cust = customerOf(quote.customerId)
    const subject = encodeURIComponent(
      `${t('quotes.docTitle')} #${quote.id.slice(0, 8).toUpperCase()} - ${company?.name ?? t('app.name')}`,
    )
    const body = encodeURIComponent(buildShareText(quote, cust))
    const to = encodeURIComponent(cust?.email ?? '')
    window.open(`mailto:${to}?subject=${subject}&body=${body}`, '_blank')

    if (canEdit && quote.status === 'draft') {
      try {
        const updated = await api.quotes.setStatus(quote.id, 'sent')
        setRows((prev) => prev?.map((q) => (q.id === updated.id ? updated : q)))
        setSelected(updated)
      } catch {
        // Ignore status update error if email client already opened
      }
    }
  }

  function handleSendWhatsapp(quote: Quote) {
    const cust = customerOf(quote.customerId)
    const digits = (cust?.phone ?? '').replace(/\D/g, '')
    const text = encodeURIComponent(buildShareText(quote, cust))
    const url = digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function handleConvert(quote: Quote) {
    if (busy || quote.status === 'converted' || quote.convertedToOrderId) return
    setBusy(true)
    setError(null)
    try {
      const { quote: updated } = await api.quotes.convertToOrder(quote.id)
      setRows((prev) => prev?.map((q) => (q.id === updated.id ? updated : q)))
      setSelected(updated)
    } catch {
      setError(t('quotes.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteQuote(quote: Quote) {
    if (busy || quote.status === 'converted' || quote.convertedToOrderId) return
    setBusy(true)
    setError(null)
    try {
      await api.quotes.delete(quote.id)
      setRows((prev) => prev?.filter((q) => q.id !== quote.id))
      setSelected(null)
    } catch {
      setError(t('quotes.deleteError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleBulkDelete(ids: string[]) {
    setBulkFeedback(null)
    try {
      const res = await api.quotes.bulkDelete(ids)
      const deleted = new Set(res.deletedIds)
      setRows((prev) => prev?.filter((q) => !deleted.has(q.id)))
      if (res.blockedIds.length > 0) {
        setBulkFeedback(
          t('quotes.bulkBlocked')
            .replace('{{deleted}}', String(res.deletedIds.length))
            .replace('{{blocked}}', String(res.blockedIds.length)),
        )
      }
    } catch {
      setBulkFeedback(t('quotes.deleteError'))
    }
  }

  if (selected) {
    const cust = customerOf(selected.customerId)
    const addr = cust?.address
    const street = addr?.street || addr?.address || addr?.line1 || ''
    const city = addr?.city || ''

    return (
      <section className="dashboard-page">
        <div className="ds-page-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Button className="quiet" onClick={() => setSelected(null)}>
              <ArrowLeft size={16} />
              {t('quotes.backToList')}
            </Button>
            <h1 style={{ margin: 0 }}>#{selected.id.slice(0, 8).toUpperCase()}</h1>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button className="secondary" onClick={() => window.print()}>
              <Printer size={16} />
              {t('quotes.print')}
            </Button>
            <Button className="secondary" onClick={() => void handleSendEmail(selected)}>
              <Mail size={16} />
              {t('quotes.sendEmail')}
            </Button>
            <Button className="secondary" onClick={() => handleSendWhatsapp(selected)}>
              <MessageCircle size={16} />
              WhatsApp
            </Button>
            {canConvert && selected.status !== 'converted' && !selected.convertedToOrderId ? (
              <Button disabled={busy || selected.items.length === 0} onClick={() => void handleConvert(selected)}>
                <CheckCircle2 size={16} />
                {t('quotes.convertToOrder')}
              </Button>
            ) : (
              selected.convertedToOrderId && (
                <Link className="ds-btn" to="/orders">
                  <ShoppingBag size={16} />
                  {t('quotes.viewConvertedOrder')}
                </Link>
              )
            )}
            {canDelete && selected.status !== 'converted' && !selected.convertedToOrderId && (
              <Button className="danger" disabled={busy} onClick={() => void handleDeleteQuote(selected)}>
                <Trash2 size={16} />
                {t('common.delete')}
              </Button>
            )}
          </div>
        </div>

        {error && <p role="alert">{error}</p>}

        <article className="card order-ticket">
          <header className="order-ticket-head">
            <div>
              <span className="order-ticket-kicker">{t('quotes.docTitle')}</span>
              <h2 style={{ margin: '0.15rem 0 0' }}>{company?.name ?? t('app.name')}</h2>
              {company && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', marginTop: '0.15rem' }}>
                  {company.legalName && (
                    <small style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                      {company.legalName}
                    </small>
                  )}
                  <small style={{ color: 'var(--color-text-secondary)' }}>
                    {[company.taxId && `RUC/Doc: ${company.taxId}`, company.address, company.phone]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </div>
              )}
            </div>
            <div className="order-ticket-meta">
              <strong style={{ fontSize: '1.05rem', fontFamily: 'ui-monospace, monospace' }}>
                #{selected.id.slice(0, 8).toUpperCase()}
              </strong>
              <small style={{ color: 'var(--color-text-secondary)' }}>
                {t('quotes.validUntil')}: {formatDate(selected.validUntil)}
              </small>
              <span
                className={`ds-badge ${
                  selected.status === 'converted' || selected.status === 'accepted'
                    ? 'active'
                    : 'pending'
                }`}
                style={{ whiteSpace: 'nowrap' }}
              >
                {t(`quotes.status_${selected.status}`)}
              </span>
            </div>
          </header>

          <div className="order-ticket-divider" />

          <section className="order-ticket-customer">
            <div>
              <small>{t('customers.name')}</small>
              <strong>{cust?.name ?? '—'}</strong>
            </div>
            <div>
              <small>{t('customers.phone')}</small>
              <strong>{cust?.phone || '—'}</strong>
            </div>
            <div>
              <small>{t('customers.email')}</small>
              <strong>{cust?.email || '—'}</strong>
            </div>
            <div>
              <small>{t('orders.delivery')}</small>
              <strong>{[street, city].filter(Boolean).join(' · ') || '—'}</strong>
            </div>
          </section>

          <div className="order-ticket-divider" />

          <div className="ds-scroll">
            <table className="order-ticket-table">
              <thead>
                <tr>
                  <th>{t('orders.qty')}</th>
                  <th>{t('products.name')}</th>
                  <th style={{ textAlign: 'right' }}>{t('orders.unitPrice')}</th>
                  <th style={{ textAlign: 'right' }}>{t('orders.total')}</th>
                </tr>
              </thead>
              <tbody>
                {selected.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                      {t('quotes.emptyItems')}
                    </td>
                  </tr>
                ) : (
                  selected.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.quantity}x</td>
                      <td>{item.name}</td>
                      <td style={{ textAlign: 'right' }}>
                        {formatAmount(item.price, currency, locale)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatAmount(item.total, currency, locale)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="order-ticket-divider" />

          <footer className="order-ticket-totals">
            <div className="order-ticket-grand">
              <strong>{t('orders.total')}</strong>
              <strong>{formatAmount(selected.total, currency, locale)}</strong>
            </div>
          </footer>
        </article>
      </section>
    )
  }

  return (
    <section className="dashboard-page">
      <style>{`
.mn-quote-meta { display:none; }
@media (max-width: 767px) {
  .mn-quote-list .ds-scroll { overflow:visible; background:transparent; border:0; border-radius:0; box-shadow:none; padding:0; }
  .mn-quote-list .ds-table { background:transparent; border:0; border-radius:0; box-shadow:none; padding:0; }
  .mn-quote-list tbody tr { background:var(--color-surface, #fff); }
  .mn-quote-list table, .mn-quote-list tbody { display:block; width:100%; min-width:0; }
  .mn-quote-list thead { display:none; }
  .mn-quote-list tbody tr { position:relative; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 8px; padding:10px; margin-bottom:8px; border:1px solid var(--color-border); border-radius:10px; }
  .mn-quote-list tbody td { display:block; padding:0; border:0; min-width:0; overflow-wrap:anywhere; }
  .mn-quote-list tbody td:has(input[type=checkbox]) { grid-column:1; grid-row:1; position:relative; z-index:2; justify-self:start; align-self:start; margin-top:2px; }
  .mn-quote-list tbody td:has(input[type=checkbox]) + td { padding-left:26px; }
  .mn-quote-list tbody td:nth-last-child(5) { grid-column:1/-1; grid-row:1; }
  .mn-quote-customer { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:3px 6px; align-items:start; }
  .mn-quote-customer .ds-name { font-size:13px; min-width:0; overflow-wrap:anywhere; }
  .mn-quote-customer .ds-name svg { display:none; }
  .mn-quote-date { white-space:nowrap; text-align:right; }
  .mn-quote-code { grid-column:1/-1; }
  .mn-quote-list tbody td:nth-last-child(4) { font-weight:750; font-size:1.05rem; }
  .mn-quote-list tbody td:nth-last-child(3) { justify-self:end; }
  .mn-quote-list tbody td:nth-last-child(3) .ds-badge { font-size:10px; padding:3px 6px; }
  .mn-quote-list tbody td:nth-last-child(2) { font-size:11px; color:var(--color-text-secondary); }
  .mn-quote-list tbody td:last-child { justify-self:end; }
  .mn-quote-list tbody td:last-child button { font-size:12px; min-height:36px; min-width:64px; padding:5px 12px; }
  .mn-quote-list tbody td:last-child button::after { content:""; position:absolute; inset:0; }
  .mn-quote-meta { display:block; font-size:11px; color:var(--color-text-secondary); margin:0; }
  .mn-quotes-head { display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:.5rem; flex-wrap:wrap; }
  .mn-quotes-head > button { width:auto; min-height:36px; padding:6px 10px; font-size:12px; gap:5px; white-space:nowrap; }
  .mn-quotes-head > button svg { width:14px; height:14px; }
}
`}</style>
      <div className="ds-page-head mn-quotes-head">
        <h1>{t('quotes.title')}</h1>
        {canCreate && customers.length > 0 && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('quotes.create')}
          </Button>
        )}
      </div>

      {bulkFeedback && <p className="ds-note" role="status">{bulkFeedback}</p>}

      {failed ? (
        <p role="alert">{t('quotes.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <div className="mn-quote-list">
        <DataTable
          rows={rows}
          onDeleteSelected={canDelete ? handleBulkDelete : undefined}
          columns={[
            [
              'quotes.customer',
              (q) => (
                <div className="mn-quote-customer">
                  <strong className="ds-name">
                    <FileText size={17} />
                    {customerName(q.customerId)}
                  </strong>
                  <span className="mn-quote-meta mn-quote-date">{formatDate(q.createdAt)}</span>
                  <span className="mn-quote-meta mn-quote-code">#{q.id.slice(0, 8).toUpperCase()}</span>
                </div>
              ),
            ],
            ['quotes.total', (q) => formatAmount(q.total, currency, locale)],
            [
              'quotes.status',
              (q) => (
                <span
                  className={`ds-badge ${
                    q.status === 'converted' || q.status === 'accepted' ? 'active' : 'pending'
                  }`}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {t(`quotes.status_${q.status}`)}
                </span>
              ),
            ],
            ['quotes.validUntil', (q) => formatDate(q.validUntil)],
          ]}
          onView={(q) => setSelected(q)}
        />
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-label={t('quotes.create')}
        onClose={() => setCreating(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setCreating(false)
        }}
      >
        <div className="ds-dialog-head">
          <h2>{t('quotes.create')}</h2>
          <Button className="quiet" onClick={() => setCreating(false)}>
            {t('common.close')}
          </Button>
        </div>
        <form className="ds-form" onSubmit={handleCreate}>
          <div className="ds-field">
            <label htmlFor="quote-customer">{t('quotes.customer')}</label>
            <div>
              <select id="quote-customer" name="customerId" required defaultValue={customers[0]?.id ?? ''}>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {createError && <p role="alert">{createError}</p>}
          <div className="ds-form-actions">
            <Button type="button" className="quiet" onClick={() => setCreating(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={busy}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  )
}
