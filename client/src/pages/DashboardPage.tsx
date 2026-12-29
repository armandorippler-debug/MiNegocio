import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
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
                ? formatAmount(salesTotal, company?.currency ?? 'PYG', locale)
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
          <h2>{t('ui.shortcuts')}</h2>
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

      <h2>{t('ui.rights')}</h2>
      <div className="ds-rights">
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
