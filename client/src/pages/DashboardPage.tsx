import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Contact,
  Package,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Metric } from '../components/ui/System'
import { menuFor } from '../layouts/navigation'
import { formatAmount } from '../../../shared/monetary'
import type { Company } from '../../../shared/types'

export default function DashboardPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rightsOpen, setRightsOpen] = useState(false)
  const [company, setCompany] = useState<Company | null>(null)
  const [ordersCount, setOrdersCount] = useState<number | null>(null)
  const [salesTotal, setSalesTotal] = useState<number | null>(null)
  const [customersCount, setCustomersCount] = useState<number | null>(null)
  const [productsCount, setProductsCount] = useState<number | null>(null)
  const [usersCount, setUsersCount] = useState<number | null>(null)
  const [rolesCount, setRolesCount] = useState<number | null>(null)

  useEffect(() => {
    if (user?.companyId && hasPermission('settings.view')) {
      api.companies
        .get(user.companyId)
        .then(setCompany)
        .catch(() => setCompany(null))
    }
    if (hasPermission('orders.view')) {
      api.orders
        .list()
        .then((list) => {
          setOrdersCount(list.length)
          setSalesTotal(list.reduce((sum, o) => sum + o.total, 0))
        })
        .catch(() => {
          setOrdersCount(null)
          setSalesTotal(null)
        })
    }
    if (hasPermission('customers.view')) {
      api.customers
        .list()
        .then((list) => setCustomersCount(list.length))
        .catch(() => setCustomersCount(null))
    }
    if (hasPermission('products.view')) {
      api.products
        .list()
        .then((list) => setProductsCount(list.length))
        .catch(() => setProductsCount(null))
    }
    if (hasPermission('users.view')) {
      api.users
        .list()
        .then((list) => setUsersCount(list.length))
        .catch(() => setUsersCount(null))
    }
    if (hasPermission('roles.view')) {
      api.roles
        .list()
        .then((list) => setRolesCount(list.length))
        .catch(() => setRolesCount(null))
    }
  }, [user?.companyId, hasPermission])

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'
  const links = menuFor(user).filter(([p]) => p !== '/dashboard')

  return (
    <section className="dashboard-page">
      <style>{`
        .dashboard-page .mn-rights-toggle { display:none; }
        .dashboard-page .mn-sales-value { font-weight:inherit; }
        @media(max-width:640px) {
          .dashboard-page { gap:.85rem; min-width:0; }
          .dashboard-page .dashboard-grid, .dashboard-page .ds-links, .dashboard-page .ds-kv { grid-template-columns:repeat(2,minmax(0,1fr)); gap:.5rem; }
          .dashboard-page .card { padding:.75rem; min-width:0; }
          .dashboard-page .ds-metric { gap:.25rem; min-width:0; }
          .dashboard-page .ds-metric span { width:32px; height:32px; }
          .dashboard-page .ds-metric strong { font-size:1.15rem; overflow-wrap:anywhere; }
          .dashboard-page .ds-metric strong .mn-sales-value { display:inline; font-size:clamp(.7rem,3.5vw,.95rem); font-weight:inherit; overflow-wrap:normal; white-space:normal; }
          .dashboard-page .mn-shortcuts-heading, .dashboard-page .ds-links { display:none; }
          .dashboard-page .ds-kv dd { overflow-wrap:anywhere; }
          .dashboard-page .ds-links a { padding:.55rem .45rem; min-height:44px; gap:.35rem; min-width:0; font-size:.8rem; overflow-wrap:anywhere; }
          .dashboard-page .ds-links a svg { flex-shrink:0; }
          .dashboard-page .ds-links a svg:last-child { display:none; }
          .dashboard-page .mn-rights-heading { display:none; }
          .dashboard-page .mn-rights-toggle { display:flex; align-items:center; justify-content:space-between; gap:.5rem; width:100%; padding:.75rem; border:1px solid var(--color-border); border-radius:var(--radius-lg); background:var(--color-surface); color:var(--color-text); font:inherit; font-weight:600; text-align:left; }
          .dashboard-page .mn-rights-toggle svg { flex-shrink:0; }
          .dashboard-page .mn-rights-toggle[aria-expanded=true] svg { transform:rotate(180deg); }
          .dashboard-page .ds-rights:not(.is-open) { display:none; }
          .dashboard-page .ds-rights span { max-width:100%; overflow-wrap:anywhere; }
          .dashboard-page .ds-rights span svg { flex-shrink:0; }
        }
        @media(max-width:340px) { .dashboard-page .ds-links { grid-template-columns:minmax(0,1fr); } }
      `}</style>
      <div className="ds-page-head">
        <h1>{t('dashboard.title')}</h1>
        {company && <Badge status={company.status} />}
      </div>

      {company ? (
        <article className="card">
          <dl className="ds-kv">
            <div>
              <dt>{t('settings.name')}</dt>
              <dd>{company.name}</dd>
            </div>
            <div>
              <dt>{t('regional.country')}</dt>
              <dd>{company.country}</dd>
            </div>
            <div>
              <dt>{t('regional.currency')}</dt>
              <dd>{company.currency}</dd>
            </div>
            <div>
              <dt>{t('regional.timezone')}</dt>
              <dd>{company.timezone}</dd>
            </div>
          </dl>
        </article>
      ) : (
        <p className="ds-note">{t('ui.info')}</p>
      )}

      <div className="dashboard-grid">
        {hasPermission('sales.view') && (
          <Metric
            icon={Wallet}
            title={t('dashboard.totalSales')}
            value={
              salesTotal !== null
                ? <b className="mn-sales-value">{formatAmount(salesTotal, company?.currency ?? 'PYG', locale)}</b>
                : '—'
            }
          />
        )}
        {hasPermission('orders.view') && (
          <Metric
            icon={ShoppingBag}
            title={t('dashboard.totalOrders')}
            value={ordersCount !== null ? ordersCount : '—'}
          />
        )}
        {hasPermission('customers.view') && (
          <Metric
            icon={Users}
            title={t('dashboard.totalCustomers')}
            value={customersCount !== null ? customersCount : '—'}
          />
        )}
        {hasPermission('products.view') && (
          <Metric
            icon={Package}
            title={t('dashboard.totalProducts')}
            value={productsCount !== null ? productsCount : '—'}
          />
        )}
        {hasPermission('users.view') && (
          <Metric
            icon={Users}
            title={t('users.title')}
            value={usersCount !== null ? usersCount : '—'}
          />
        )}
        {hasPermission('roles.view') && (
          <Metric
            icon={Contact}
            title={t('roles.title')}
            value={rolesCount !== null ? rolesCount : '—'}
          />
        )}
      </div>

      {!!links.length && (
        <>
          <h2 className="mn-shortcuts-heading">{t('ui.shortcuts')}</h2>
          <div className="ds-links">
            {links.map(([path, key, Icon]) => (
              <Link key={path} to={path}>
                <Icon size={20} />
                {t(key)}
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </div>
        </>
      )}

      <h2 className="mn-rights-heading">{t('ui.rights')}</h2>
      <button type="button" className="mn-rights-toggle" aria-expanded={rightsOpen} aria-controls="mn-dashboard-rights" onClick={() => setRightsOpen(v => !v)}>
        {t('ui.rights')} ({user?.permissions.length ?? 0}) <ChevronDown size={20} />
      </button>
      <div id="mn-dashboard-rights" className={'ds-rights' + (rightsOpen ? ' is-open' : '')}>
        {user?.permissions.map((p) => (
          <span key={p}>
            <CheckCircle2 size={16} />
            {t('rights.' + p.replaceAll('.', '_'))}
          </span>
        ))}
      </div>
    </section>
  )
}
