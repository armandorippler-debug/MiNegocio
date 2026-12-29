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
import type { Company, Order, Customer } from '../../../shared/types'

type Period = 'today' | 'week' | 'month' | 'year'
function dateKey(value: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(value)
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-')
}
function bounds(period: Period, zone: string) {
  const today = new Date(dateKey(new Date(),zone)+'T00:00:00Z')
  const y=today.getUTCFullYear(), m=today.getUTCMonth(), d=today.getUTCDate()
  const day=(y:number,m:number,d:number)=>new Date(Date.UTC(y,m,d))
  const shift=(n:number)=>day(y,m,d+n)
  const key=(v:Date)=>v.toISOString().slice(0,10)
  if(period==='today')return [key(today),key(today),key(shift(-1)),key(shift(-1))]
  if(period==='week')return [key(shift(-6)),key(today),key(shift(-13)),key(shift(-7))]
  const pm=period==='month'?m-1:m, py=period==='year'?y-1:y
  const end=day(py,pm,Math.min(d,day(py,pm+1,0).getUTCDate()))
  return [key(day(y,period==='year'?0:m,1)),key(today),key(day(py,period==='year'?0:pm,1)),key(end)]
}
export default function DashboardPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rightsOpen, setRightsOpen] = useState(false)
  const [company, setCompany] = useState<Company | null>(null)
  const [period,setPeriod]=useState<Period>('month')
  const [orders,setOrders]=useState<Order[] | null>(null)
  const [customers,setCustomers]=useState<Customer[] | null>(null)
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
        .then(setOrders)
        .catch(() => setOrders(null))
    }
    if (hasPermission('customers.view')) {
      api.customers
        .list()
        .then(setCustomers)
        .catch(() => setCustomers(null))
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
  const es=language==='es'
  let zone=company?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  try { dateKey(new Date(),zone) } catch { zone='UTC' }
  const [start,end,prevStart,prevEnd]=bounds(period,zone)
  function within<T extends {createdAt:string}>(rows:T[]|null,a:string,b:string):T[]|null {
    return rows?.filter(row=>{const dt=new Date(row.createdAt);if(!Number.isFinite(dt.getTime()))return false;const k=dateKey(dt,zone);return k>=a&&k<=b}) ?? null
  }
  const currentOrders=within(orders,start,end), previousOrders=within(orders,prevStart,prevEnd)
  const currentCustomers=within(customers,start,end), previousCustomers=within(customers,prevStart,prevEnd)
  const currency=company?.currency ?? orders?.[0]?.currency ?? 'PYG'
  const sum=(rows:Order[]|null)=>rows===null||rows.some(o=>o.status!=='cancelled'&&o.currency!==currency)?null:rows.filter(o=>o.status!=='cancelled').reduce((n,o)=>n+o.total,0)
  const salesTotal=sum(currentOrders), ordersCount=currentOrders?.length??null, customersCount=currentCustomers?.length??null
  function trend(current:number|null,previous:number|null) {
    if(current===null||previous===null)return null
    const change=previous===0?null:(current-previous)/previous*100
    const label=change===null?(current===0?'0%':es?'Nuevo':'Novo'):(change>0?'+':'')+new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(change)+'%'
    return <small className="mn-trend" style={{color:current>previous?'var(--color-success)':current<previous?'#dc2626':'var(--color-text-secondary)'}} title={prevStart+' – '+prevEnd}>{current>previous?'↑ ':current<previous?'↓ ':''}{label}</small>
  }
  const links = menuFor(user).filter(([p]) => p !== '/dashboard')

  return (
    <section className="dashboard-page">
      <style>{`
        .dashboard-page .mn-rights-toggle, .dashboard-page .mn-region { display:none; }
        .dashboard-page .mn-sales-value { font-weight:inherit; }
        .dashboard-page .mn-trend { position:absolute; right:.65rem; top:.8rem; font-size:.75rem; font-weight:650; }
        .dashboard-page .mn-commercial-metric { position:relative; min-width:0; }
        .dashboard-page .mn-commercial-metric .ds-metric { height:100%; box-sizing:border-box; }
        .dashboard-page .mn-period { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; font-size:.8rem; }
        .dashboard-page .mn-period select { max-width:100%; padding:.45rem; color:var(--color-text); background:var(--color-surface); border:1px solid var(--color-border); border-radius:8px; }
        @media(max-width:640px) {
          .dashboard-page .mn-rights-heading, .dashboard-page .mn-rights-toggle, .dashboard-page #mn-dashboard-rights { display:none !important; }
          .dashboard-page .mn-region { display:block; font-size:.75rem; color:var(--color-text-secondary); }
          .dashboard-page .mn-period { justify-content:space-between; }
          .dashboard-page .mn-period select { margin-left:auto; max-width:52%; }
          .dashboard-page .mn-period small { flex-basis:100%; }
          .dashboard-page .mn-company-summary { display:none; }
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
        <div><h1>{t('dashboard.title')}</h1>{company && <small className="mn-region">{company.country} · {company.currency}</small>}</div>
        {company && <Badge status={company.status} />}
      </div>

      {company ? (
        <article className="card mn-company-summary">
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

      <label className="mn-period">{es?'Período comercial':'Período comercial'}
        <select value={period} onChange={e=>setPeriod(e.target.value as Period)}>
          <option value="today">{es?'Hoy':'Hoje'}</option>
          <option value="week">{es?'Últimos 7 días':'Últimos 7 dias'}</option>
          <option value="month">{es?'Este mes':'Este mês'}</option>
          <option value="year">{es?'Este año':'Este ano'}</option>
        </select>
        <small>{es?'Comparado con':'Comparado com'} {prevStart} – {prevEnd}</small>
      </label>
      <div className="dashboard-grid">
        {hasPermission('sales.view') && (
          <div className="mn-commercial-metric"><Metric
            icon={Wallet}
            title={t('dashboard.totalSales')}
            value={
              salesTotal !== null
                ? <b className="mn-sales-value">{formatAmount(salesTotal, currency, locale)}</b>
                : '—'
            }
          />{trend(salesTotal,sum(previousOrders))}</div>
        )}
        {hasPermission('orders.view') && (
          <div className="mn-commercial-metric"><Metric
            icon={ShoppingBag}
            title={t('dashboard.totalOrders')}
            value={ordersCount !== null ? ordersCount : '—'}
          />{trend(ordersCount,previousOrders?.length??null)}</div>
        )}
        {hasPermission('customers.view') && (
          <div className="mn-commercial-metric"><Metric
            icon={Users}
            title={es?'Nuevos clientes':'Novos clientes'}
            value={customersCount !== null ? customersCount : '—'}
          />{trend(customersCount,previousCustomers?.length??null)}</div>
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
