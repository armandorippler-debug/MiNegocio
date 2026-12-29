import { CheckCircle2, Clock, PackageCheck, Truck, XCircle } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import type { Order, OrderPaymentStatus } from '../../../../shared/types'

export function resolveOrderPaymentStatus(order: Pick<Order, 'status' | 'total' | 'paidAmount' | 'paymentStatus'>): OrderPaymentStatus {
  if (order.paymentStatus) return order.paymentStatus
  const paid = typeof order.paidAmount === 'number' ? order.paidAmount : order.status === 'paid' ? order.total : 0
  if (paid >= order.total && order.total > 0) return 'paid'
  if (paid > 0) return 'partial'
  return 'unpaid'
}

export function OrderPaymentBadge({
  paymentStatus,
  isOverdue,
}: {
  paymentStatus: OrderPaymentStatus
  isOverdue?: boolean
}) {
  const { t } = useI18n()
  const tone =
    paymentStatus === 'paid'
      ? 'active'
      : isOverdue
        ? 'suspended'
        : 'pending'
  const labelKey =
    isOverdue && paymentStatus !== 'paid'
      ? 'finance.statusOverdue'
      : `finance.status_${paymentStatus}`
  return <span className={`ds-badge ${tone}`} style={{ whiteSpace: 'nowrap' }}>{t(labelKey)}</span>
}

export function OrderStatusBadge({ status }: { status: Order['status'] }) {
  const { t } = useI18n()
  const tone =
    status === 'delivered'
      ? 'active'
      : status === 'cancelled'
        ? 'suspended'
        : status === 'pending'
          ? 'pending'
          : 'active'

  const displayKey =
    status === 'pending' || status === 'paid' ? 'orders.delivery_preparing' : `orders.status_${status}`

  return (
    <span className={`ds-badge ${tone}`} style={{ whiteSpace: 'nowrap' }} data-order-status={status}>
      {t(displayKey)}
    </span>
  )
}

export function OrderTracker({
  status,
}: {
  status: Order['status']
  paymentCondition?: 'cash' | 'credit'
}) {
  const { t } = useI18n()

  if (status === 'cancelled') {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.625rem 0.875rem',
          borderRadius: '10px',
          background: '#fef2f2',
          color: '#b91c1c',
          fontSize: 'var(--text-sm)',
          fontWeight: 600,
        }}
      >
        <XCircle size={17} />
        <span>{t('orders.status_cancelled')}</span>
      </div>
    )
  }

  const currentIdx =
    status === 'delivered' ? 2 : status === 'shipped' ? 1 : 0

  const steps = [
    {
      key: 'pending',
      label: t('orders.delivery_preparing'),
      Icon: Clock,
    },
    {
      key: 'shipped',
      label: t('orders.status_shipped'),
      Icon: Truck,
    },
    {
      key: 'delivered',
      label: t('orders.status_delivered'),
      Icon: PackageCheck,
    },
  ]

  return (
    <div className="order-tracker" role="list" aria-label={t('orders.timeline')}>
      {steps.map((s, idx) => {
        const done = idx < currentIdx || (idx === 2 && status === 'delivered')
        const active = idx === currentIdx && status !== 'delivered'
        const Icon = done ? CheckCircle2 : s.Icon
        return (
          <div
            key={s.key}
            role="listitem"
            className={`order-step${done ? ' is-done' : ''}${active ? ' is-active' : ''}`}
          >
            <span className="order-step-icon">
              <Icon size={16} />
            </span>
            <span className="order-step-label">{s.label}</span>
          </div>
        )
      })}
    </div>
  )
}
