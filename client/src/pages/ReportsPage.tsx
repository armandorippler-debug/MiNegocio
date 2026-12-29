import { useEffect, useState } from 'react'
import { AlertTriangle, BarChart3, Package, ShoppingBag, Wallet } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { DataTable, Metric } from '../components/ui/System'
import { formatAmount } from '../../../shared/monetary'
import type { Currency } from '../../../shared/types'

export default function ReportsPage() {
  const { t, language } = useI18n()
  const [summary, setSummary] = useState<{
    currency: Currency
    totalSales: number
    ordersCount: number
    averageTicket: number
    customersCount: number
    productsCount: number
    publishedProducts: number
    byChannel: Record<string, { count: number; total: number }>
    lowStock: Array<{ id: string; name: string; sku: string; stock: number }>
  } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api.reports
      .summary()
      .then(setSummary)
      .catch(() => setFailed(true))
  }, [])

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('reports.title')}</h1>
      </div>

      {failed ? (
        <p role="alert">{t('reports.loadError')}</p>
      ) : !summary ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <Metric
              icon={Wallet}
              title={t('dashboard.totalSales')}
              value={formatAmount(summary.totalSales, summary.currency, locale)}
            />
            <Metric
              icon={BarChart3}
              title={t('reports.averageTicket')}
              value={formatAmount(summary.averageTicket, summary.currency, locale)}
            />
            <Metric
              icon={ShoppingBag}
              title={t('reports.ordersCount')}
              value={summary.ordersCount}
            />
            <Metric
              icon={Package}
              title={t('reports.publishedProducts')}
              value={`${summary.publishedProducts}/${summary.productsCount}`}
            />
          </div>

          <h2>{t('reports.byChannel')}</h2>
          <div className="dashboard-grid">
            {Object.entries(summary.byChannel).map(([channel, data]) => (
              <article key={channel} className="card">
                <h3>{channel}</h3>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
                  {t('reports.ordersCount')}: {data.count}
                </p>
                <strong style={{ fontSize: '1.125rem' }}>
                  {formatAmount(data.total, summary.currency, locale)}
                </strong>
              </article>
            ))}
          </div>

          <h2>{t('reports.lowStock')}</h2>
          <DataTable
            rows={summary.lowStock}
            columns={[
              [
                'products.name',
                (p) => (
                  <strong className="ds-name">
                    <AlertTriangle size={16} />
                    {p.name}
                  </strong>
                ),
              ],
              ['products.sku', (p) => p.sku || '—'],
              ['products.stock', (p) => p.stock],
            ]}
            details={(p) => (
              <>
                <h3>{p.name}</h3>
                <p>
                  {t('products.sku')}: {p.sku || '—'}
                </p>
                <p>
                  {t('products.stock')}: {p.stock}
                </p>
              </>
            )}
          />
        </>
      )}
    </section>
  )
}
