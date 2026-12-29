import { useEffect, useRef, useState } from 'react'
import { Boxes, Plus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable, Field } from '../components/ui/System'
import { formatAmount } from '../../../shared/monetary'
import type { Currency, Plan } from '../../../shared/types'

function PlanEditor({
  plan,
  locale,
  canManage,
  onUpdated,
}: {
  plan: Plan
  locale: string
  canManage: boolean
  onUpdated: (p: Plan) => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(plan.name)
  const [price, setPrice] = useState(String(plan.price))
  const [currency, setCurrency] = useState<Currency>(plan.currency)
  const [products, setProducts] = useState(String(plan.limits.products))
  const [users, setUsers] = useState(String(plan.limits.users))
  const [sellers, setSellers] = useState(String(plan.limits.sellers))
  const [storage, setStorage] = useState(String(plan.limits.storage))
  const [active, setActive] = useState(plan.active)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const isDirty =
    name !== plan.name ||
    price !== String(plan.price) ||
    currency !== plan.currency ||
    products !== String(plan.limits.products) ||
    users !== String(plan.limits.users) ||
    sellers !== String(plan.limits.sellers) ||
    storage !== String(plan.limits.storage) ||
    active !== plan.active

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await api.plans.update(plan.id, {
        name,
        price: Number(price),
        currency,
        active,
        limits: {
          ...plan.limits,
          products: Number(products),
          users: Number(users),
          sellers: Number(sellers),
          storage: Number(storage),
        },
      })
      onUpdated(updated)
      setSaved(true)
    } catch {
      setError(t('plans.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <h3>{plan.name}</h3>
      {canManage ? (
        <form className="ds-form" onSubmit={save}>
          <Field
            id={`p-name-${plan.id}`}
            label={t('plans.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Field
            id={`p-price-${plan.id}`}
            label={t('plans.price')}
            type="number"
            min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
          <div className="ds-field">
            <label htmlFor={`p-curr-${plan.id}`}>{t('plans.currency')}</label>
            <div>
              <select
                id={`p-curr-${plan.id}`}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
              >
                <option value="BRL">BRL</option>
                <option value="PYG">PYG</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>
          <Field
            id={`p-prod-${plan.id}`}
            label={t('plans.productsLimit')}
            type="number"
            min={0}
            value={products}
            onChange={(e) => setProducts(e.target.value)}
            required
          />
          <Field
            id={`p-users-${plan.id}`}
            label={t('plans.usersLimit')}
            type="number"
            min={0}
            value={users}
            onChange={(e) => setUsers(e.target.value)}
            required
          />
          <Field
            id={`p-sell-${plan.id}`}
            label={t('plans.sellersLimit')}
            type="number"
            min={0}
            value={sellers}
            onChange={(e) => setSellers(e.target.value)}
            required
          />
          <Field
            id={`p-stor-${plan.id}`}
            label={t('plans.storageLimit')}
            type="number"
            min={0}
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
            required
          />
          <label className="permission-item">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            <span>{t('plans.active')}</span>
          </label>
          {error && <p role="alert">{error}</p>}
          {saved && <p className="ds-note">{t('common.success')}</p>}
          <div className="ds-form-actions">
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p>
            {t('plans.price')}: {formatAmount(plan.price, plan.currency, locale)}
          </p>
          <p>
            {t('plans.productsLimit')}: {plan.limits.products}
          </p>
          <p>
            {t('plans.usersLimit')}: {plan.limits.users}
          </p>
          <p>
            {t('plans.storageLimit')}: {plan.limits.storage}
          </p>
          <h4>{t('plans.features')}</h4>
          {plan.features.map((f) => (
            <p key={f}>• {f}</p>
          ))}
        </>
      )}
    </div>
  )
}

export default function PlansPage() {
  const { hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Plan[]>()
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canManage = hasPermission('subscription.manage')
  const locale = language === 'es' ? 'es-PY' : 'pt-BR'

  useEffect(() => {
    api.plans
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    const modules = String(form.get('modules') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const features = String(form.get('features') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    try {
      const created = await api.plans.create({
        name: String(form.get('name')),
        price: Number(form.get('price')),
        currency: String(form.get('currency')) as Currency,
        active: true,
        features: features.length ? features : [String(form.get('name'))],
        limits: {
          storage: Number(form.get('storage')),
          products: Number(form.get('products')),
          sellers: Number(form.get('sellers')),
          users: Number(form.get('users')),
          modules: modules.length ? modules : ['dashboard', 'products', 'settings'],
          additionalResources: [],
        },
      })
      setRows((prev) => (prev ? [...prev, created] : [created]))
      e.currentTarget.reset()
      setCreating(false)
    } catch {
      setCreateError(t('plans.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('plans.title')}</h1>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('plans.create')}
          </Button>
        )}
      </div>

      {failed ? (
        <p role="alert">{t('plans.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            [
              'plans.name',
              (p) => (
                <strong className="ds-name">
                  <Boxes size={17} />
                  {p.name}
                </strong>
              ),
            ],
            ['plans.price', (p) => formatAmount(p.price, p.currency, locale)],
            ['plans.productsLimit', (p) => p.limits.products],
            ['plans.usersLimit', (p) => p.limits.users],
            ['plans.active', (p) => <Badge status={p.active ? 'active' : 'inactive'} />],
          ]}
          details={(p) => (
            <PlanEditor
              key={p.id}
              plan={p}
              locale={locale}
              canManage={canManage}
              onUpdated={(updated) =>
                setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
              }
            />
          )}
        />
      )}

      {canManage && (
        <dialog
          ref={dialogRef}
          className="ds-dialog"
          aria-label={t('plans.create')}
          onClose={() => setCreating(false)}
        >
          <h2>{t('plans.create')}</h2>
          <form className="ds-form" onSubmit={handleCreate}>
            <Field id="new-p-name" name="name" label={t('plans.name')} required />
            <Field
              id="new-p-price"
              name="price"
              type="number"
              min={0}
              defaultValue={49900}
              label={t('plans.price')}
              required
            />
            <div className="ds-field">
              <label htmlFor="new-p-curr">{t('plans.currency')}</label>
              <div>
                <select id="new-p-curr" name="currency" defaultValue="BRL">
                  <option value="BRL">BRL</option>
                  <option value="PYG">PYG</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
            <Field
              id="new-p-prod"
              name="products"
              type="number"
              min={0}
              defaultValue={200}
              label={t('plans.productsLimit')}
              required
            />
            <Field
              id="new-p-users"
              name="users"
              type="number"
              min={0}
              defaultValue={10}
              label={t('plans.usersLimit')}
              required
            />
            <Field
              id="new-p-sell"
              name="sellers"
              type="number"
              min={0}
              defaultValue={5}
              label={t('plans.sellersLimit')}
              required
            />
            <Field
              id="new-p-stor"
              name="storage"
              type="number"
              min={0}
              defaultValue={5000}
              label={t('plans.storageLimit')}
              required
            />
            <Field
              id="new-p-mod"
              name="modules"
              defaultValue="dashboard, products, categories, users, roles, settings"
              label={t('plans.modules')}
              required
            />
            <Field
              id="new-p-feat"
              name="features"
              defaultValue="200 produtos, 10 usuários"
              label={t('plans.features')}
              required
            />
            {createError && <p role="alert">{createError}</p>}
            <div className="ds-form-actions">
              <Button className="quiet" onClick={() => setCreating(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(busy ? 'common.loading' : 'common.create')}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  )
}
