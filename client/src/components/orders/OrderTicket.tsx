import { useI18n } from '../../contexts/I18nContext'
import { formatAmount } from '../../../../shared/monetary'
import { OrderPaymentBadge, OrderStatusBadge, resolveOrderPaymentStatus } from './OrderTracker'
import type { Company, Customer, Order } from '../../../../shared/types'

export function OrderTicket({
  order,
  customer,
  company,
  locale,
  formattedDate,
}: {
  order: Order
  customer?: Customer
  company?: Pick<Company, 'name' | 'legalName' | 'taxId' | 'address' | 'phone'> | null
  locale: string
  formattedDate: string
}) {
  const { t } = useI18n()
  const addr = customer?.address
  const street = addr?.street || addr?.address || addr?.line1 || ''
  const city = addr?.city || ''
  const isInvoiced = Boolean(order.invoiced)
  const isCredit = order.paymentCondition === 'credit'
  const vat10 = Math.round(order.total / 11)
  const issuedDateFormatted = order.invoicedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(order.invoicedAt),
      )
    : formattedDate

  return (
    <article className="card order-ticket">
      <style>{`
        .order-ticket .mn-ticket-cell-label { display:none; }
        @media screen and (max-width:767px) {
          .card.order-ticket { padding:12px !important; gap:10px !important; min-width:0; max-width:100%; box-sizing:border-box; }
          .order-ticket .order-ticket-head { display:flex; flex-direction:column; align-items:stretch; gap:10px; }
          .order-ticket .order-ticket-head h2 { font-size:18px; }
          .order-ticket .order-ticket-kicker { font-size:10px; }
          .order-ticket .order-ticket-head small { font-size:11px; overflow-wrap:anywhere; }
          .order-ticket .order-ticket-meta { text-align:left; align-items:flex-start; gap:4px; }
          .order-ticket .order-ticket-meta > strong { font-size:14px !important; }
          .order-ticket .order-ticket-meta > div { justify-content:flex-start !important; align-items:flex-start !important; gap:4px !important; }
          .order-ticket .order-ticket-meta .ds-badge { font-size:10px !important; padding:3px 5px !important; min-height:0; max-width:100%; white-space:normal !important; }
          .order-ticket .order-ticket-divider { margin:4px 0 !important; }
          .order-ticket .order-ticket-customer { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px !important; }
          .order-ticket .order-ticket-customer > div { min-width:0; }
          .order-ticket .order-ticket-customer > div:first-child, .order-ticket .order-ticket-customer > div:nth-last-child(-n+2) { grid-column:1/-1; }
          .order-ticket .order-ticket-customer small { font-size:10px; }
          .order-ticket .order-ticket-customer strong { font-size:12px; overflow-wrap:anywhere; }
          .order-ticket > .ds-scroll { overflow:visible; min-width:0; width:100%; }
          .order-ticket .order-ticket-table { display:block; min-width:0 !important; width:100%; }
          .order-ticket .order-ticket-table thead { display:none; }
          .order-ticket .order-ticket-table tbody { display:block; width:100%; }
          .order-ticket .order-ticket-table tr { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; padding:9px 0; border-bottom:1px solid var(--color-border); }
          .order-ticket .order-ticket-table td { display:block; min-width:0; padding:0 !important; border:0 !important; font-size:12px; overflow-wrap:anywhere; white-space:normal !important; text-align:left !important; }
          .order-ticket .order-ticket-table td:nth-child(2) { grid-column:1/-1; grid-row:1; font-weight:650; font-size:13px; }
          .order-ticket .mn-ticket-cell-label { display:block; font-size:10px; color:var(--color-text-secondary); font-weight:400; }
          .order-ticket .order-ticket-totals { width:100% !important; min-width:0 !important; margin-left:0 !important; font-size:12px; box-sizing:border-box; }
          .order-ticket .order-ticket-grand { font-size:14px; }
          .order-ticket > .ds-scroll, .order-ticket .order-ticket-table, .order-ticket .order-ticket-table tbody { border:0 !important; border-radius:0 !important; box-shadow:none !important; background:transparent !important; padding:0 !important; }
          .order-ticket .order-ticket-table tr { grid-template-columns:minmax(0,.5fr) minmax(0,1.25fr) minmax(0,1.25fr); border:0; border-bottom:1px solid var(--color-border); border-radius:0; box-shadow:none; padding:10px 4px; }
          .order-ticket .order-ticket-table tr:nth-child(even) { background:color-mix(in srgb, var(--color-text) 3%, transparent); }
          .order-ticket .order-ticket-table td:not(:nth-child(2)) { font-size:11px; white-space:nowrap !important; overflow-wrap:normal; }
          .order-ticket .order-ticket-table td:nth-child(n+3) { text-align:right !important; }
          .order-ticket .order-ticket-table td .mn-ticket-cell-label { white-space:normal; }

        }
      `}</style>
      <header className="order-ticket-head">
        <div>
          <span className="order-ticket-kicker">
            {t(isInvoiced ? 'orders.invoiceTitle' : 'orders.ticketTitle')}
          </span>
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
            {isInvoiced && order.invoiceNumber
              ? order.invoiceNumber
              : `#${order.id.slice(0, 8).toUpperCase()}`}
          </strong>
          <small style={{ color: 'var(--color-text-secondary)' }}>
            {isInvoiced ? `${t('orders.invoiceIssuedAt')}: ${issuedDateFormatted}` : formattedDate}
          </small>

          {isInvoiced ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
              {(order.invoiceStatus === 'cancelled' || order.invoiceStatus === 'credited') && (
                <span className="ds-badge suspended" style={{ whiteSpace: 'nowrap' }}>
                  {order.invoiceStatus === 'credited'
                    ? `${t('orders.invoiceCredited')}${order.creditNoteNumber ? ` · ${order.creditNoteNumber}` : ''}`
                    : t('orders.invoiceCancelled')}
                </span>
              )}
              <span className="ds-badge active" style={{ whiteSpace: 'nowrap' }}>
                {t('orders.invoiceConditionLabel')}:{' '}
                {isCredit ? t('orders.paymentCredit') : t('orders.paymentCash')}
                {isCredit && (order.installments?.length ?? 0) > 0
                  ? ` (${order.installments!.length})`
                  : ''}
              </span>
              <small style={{ color: 'var(--color-text-secondary)' }}>
                {t('orders.invoiceRef')} #{order.id.slice(0, 8).toUpperCase()}
              </small>
              {(order.invoiceHistory?.length ?? 0) > 0 && (
                <small style={{ color: 'var(--color-text-secondary)' }}>
                  {t('orders.replacesInvoice')}:{' '}
                  {order.invoiceHistory!.map((h) => h.invoiceNumber).join(', ')}
                </small>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <OrderStatusBadge status={order.status} />
              <OrderPaymentBadge
                paymentStatus={resolveOrderPaymentStatus(order)}
                isOverdue={Boolean(
                  order.dueDate &&
                    resolveOrderPaymentStatus(order) !== 'paid' &&
                    order.status !== 'cancelled' &&
                    new Date(order.dueDate).getTime() < Date.now(),
                )}
              />
              <span className="ds-badge pending" style={{ whiteSpace: 'nowrap' }}>
                {t('orders.notInvoiced')}
              </span>
            </div>
          )}
        </div>
      </header>

      <div className="order-ticket-divider" />

      <section className="order-ticket-customer">
        <div>
          <small>{t('customers.name')}</small>
          <strong>{customer?.name ?? '—'}</strong>
        </div>
        {isInvoiced && (
          <div>
            <small>{t('orders.invoiceCustomerDoc')}</small>
            <strong>{customer?.document || '—'}</strong>
          </div>
        )}
        <div>
          <small>{t('customers.phone')}</small>
          <strong>{customer?.phone || '—'}</strong>
        </div>
        <div>
          <small>{t('customers.email')}</small>
          <strong>{customer?.email || '—'}</strong>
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
              {isInvoiced ? (
                <>
                  <th style={{ textAlign: 'right' }}>{t('orders.invoiceExempt')}</th>
                  <th style={{ textAlign: 'right' }}>{t('orders.invoiceVat5')}</th>
                  <th style={{ textAlign: 'right' }}>{t('orders.invoiceVat10')}</th>
                </>
              ) : (
                <th style={{ textAlign: 'right' }}>{t('orders.total')}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td><span className="mn-ticket-cell-label">{t('orders.qty')}</span>{item.quantity}x</td>
                <td>{item.name}</td>
                <td style={{ textAlign: 'right' }}>
                  <span className="mn-ticket-cell-label">{t('orders.unitPrice')}</span>{formatAmount(item.price, order.currency, locale)}
                </td>
                {isInvoiced ? (
                  <>
                    <td style={{ textAlign: 'right', color: 'var(--color-text-secondary)' }}><span className="mn-ticket-cell-label">{t('orders.invoiceExempt')}</span>0</td>
                    <td style={{ textAlign: 'right', color: 'var(--color-text-secondary)' }}><span className="mn-ticket-cell-label">{t('orders.invoiceVat5')}</span>0</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      <span className="mn-ticket-cell-label">{t(isInvoiced ? 'orders.invoiceVat10' : 'orders.total')}</span>{formatAmount(item.total, order.currency, locale)}
                    </td>
                  </>
                ) : (
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>
                    <span className="mn-ticket-cell-label">{t(isInvoiced ? 'orders.invoiceVat10' : 'orders.total')}</span>{formatAmount(item.total, order.currency, locale)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="order-ticket-divider" />

      {isInvoiced ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
              alignItems: 'start',
            }}
          >
            <div style={{ fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <strong style={{ fontSize: 'var(--text-xs)', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>
                {t('orders.invoiceConditionLabel')}: {isCredit ? t('orders.paymentCredit') : t('orders.paymentCash')}
              </strong>
              {isCredit ? (
                (order.installments?.length ?? 0) > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    {order.installments!.map((inst) => (
                      <small key={inst.id} style={{ color: 'var(--color-text-secondary)' }}>
                        {inst.number}/{order.installments!.length} ·{' '}
                        {new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(
                          new Date(inst.dueDate),
                        )}{' '}
                        · <strong>{formatAmount(inst.amount, order.currency, locale)}</strong>
                      </small>
                    ))}
                  </div>
                ) : order.dueDate ? (
                  <small style={{ color: 'var(--color-text-secondary)' }}>
                    {t('finance.dueDate')}:{' '}
                    <strong>
                      {new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(
                        new Date(order.dueDate),
                      )}
                    </strong>
                  </small>
                ) : null
              ) : (order.payments?.length ?? 0) > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {order.payments!.map((p) => (
                    <small key={p.id} style={{ color: 'var(--color-text-secondary)' }}>
                      {t(`finance.method_${p.method}`)} ·{' '}
                      <strong>{formatAmount(p.amount, order.currency, locale)}</strong>
                    </small>
                  ))}
                </div>
              ) : null}
            </div>

            <footer className="order-ticket-totals" style={{ marginLeft: 0, width: '100%' }}>
              <div>
                <span>{t('storefront.subtotal')}</span>
                <span>{formatAmount(order.subtotal, order.currency, locale)}</span>
              </div>
              {order.discount > 0 && (
                <div>
                  <span>Desconto</span>
                  <span>-{formatAmount(order.discount, order.currency, locale)}</span>
                </div>
              )}
              <div className="order-ticket-grand">
                <strong>{t('orders.total')}</strong>
                <strong>{formatAmount(order.total, order.currency, locale)}</strong>
              </div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                <span>
                  {t('orders.invoiceVatSummary')} ({t('orders.invoiceVat10')})
                </span>
                <span>{formatAmount(vat10, order.currency, locale)}</span>
              </div>
            </footer>
          </div>

          <div
            style={{
              borderTop: '1px dashed var(--color-border)',
              paddingTop: '0.5rem',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
              textAlign: 'center',
            }}
          >
            {t('orders.invoiceFooterNote')}
          </div>
        </div>
      ) : (
        <footer className="order-ticket-totals">
          <div>
            <span>{t('storefront.subtotal')}</span>
            <span>{formatAmount(order.subtotal, order.currency, locale)}</span>
          </div>
          {order.discount > 0 && (
            <div>
              <span>Desconto</span>
              <span>-{formatAmount(order.discount, order.currency, locale)}</span>
            </div>
          )}
          <div className="order-ticket-grand">
            <strong>{t('orders.total')}</strong>
            <strong>{formatAmount(order.total, order.currency, locale)}</strong>
          </div>
          {(order.paidAmount ?? 0) > 0 && (
            <div>
              <span>{t('finance.paidAmount')}</span>
              <span>{formatAmount(order.paidAmount ?? 0, order.currency, locale)}</span>
            </div>
          )}
          {resolveOrderPaymentStatus(order) !== 'paid' && (order.paidAmount ?? 0) > 0 && (
            <div>
              <strong>{t('finance.remainingAmount')}</strong>
              <strong>
                {formatAmount(Math.max(0, order.total - (order.paidAmount ?? 0)), order.currency, locale)}
              </strong>
            </div>
          )}
          {order.dueDate && (
            <div>
              <span>{t('finance.dueDate')}</span>
              <span>
                {new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(
                  new Date(order.dueDate),
                )}
              </span>
            </div>
          )}
        </footer>
      )}
    </article>
  )
}
