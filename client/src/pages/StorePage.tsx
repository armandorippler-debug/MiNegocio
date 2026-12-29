import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, ShoppingBag, Trash2, UserRound } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { Button, Field } from '../components/ui/System'
import { OrderPaymentBadge, OrderStatusBadge, OrderTracker, resolveOrderPaymentStatus } from '../components/orders/OrderTracker'
import { formatAmount } from '../../../shared/monetary'
import { favoritesStorageKey } from '../utils/storeKeys'
import type { Currency, Order } from '../../../shared/types'

type BuyerTab = 'profile' | 'orders' | 'favorites'

const StorePage: React.FC = () => {
  const { t, language: uiLanguage } = useI18n()
  const { user } = useAuth()
  const [tab, setTab] = useState<BuyerTab>('profile')
  const [store, setStore] = useState<{ name: string; slug: string; currency: Currency } | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [favorites, setFavorites] = useState<Array<{ id: string; name: string; brand: string }>>([])
  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [street, setStreet] = useState('')
  const [city, setCity] = useState('')
  const [savedSnapshot, setSavedSnapshot] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.buyer
      .store()
      .then((s) => {
        setStore(s)
        try {
          const raw = localStorage.getItem(favoritesStorageKey(s.slug, user?.id))
          setFavorites(raw ? JSON.parse(raw) : [])
        } catch {
          setFavorites([])
        }
      })
      .catch(() => setStore(null))
    api.buyer
      .orders()
      .then(setOrders)
      .catch(() => setOrders([]))
    api.buyer
      .profile()
      .then((p) => {
        const st = p.address?.street || p.address?.address || p.address?.line1 || ''
        const ct = p.address?.city || ''
        setName(p.name)
        setPhone(p.phone)
        setStreet(st)
        setCity(ct)
        setSavedSnapshot(
          JSON.stringify({ name: p.name, phone: p.phone, street: st, city: ct }),
        )
      })
      .catch(() => {})
  }, [])

  const locale = uiLanguage === 'es' ? 'es-PY' : 'pt-BR'
  const currentSnapshot = JSON.stringify({ name, phone, street, city })
  const isDirty = Boolean(savedSnapshot) && currentSnapshot !== savedSnapshot

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setSaved(false)
    setError(null)
    try {
      const updated = await api.buyer.updateProfile({
        name,
        phone,
        language: uiLanguage,
        address: { street: street.trim(), city: city.trim() },
      })
      const nextSt = street.trim()
      const nextCt = city.trim()
      setName(updated.name)
      setPhone(updated.phone)
      setStreet(nextSt)
      setCity(nextCt)
      setSavedSnapshot(
        JSON.stringify({
          name: updated.name,
          phone: updated.phone,
          street: nextSt,
          city: nextCt,
        }),
      )
      setSaved(true)
    } catch {
      setError(t('store.profileError'))
    } finally {
      setBusy(false)
    }
  }

  function removeFavorite(id: string) {
    if (!store) return
    const next = favorites.filter((f) => f.id !== id)
    setFavorites(next)
    try {
      localStorage.setItem(favoritesStorageKey(store.slug, user?.id), JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  return (
    <section className="store-page">
      <div className="ds-page-head">
        <div>
          <h1>{store?.name ?? t('store.title')}</h1>
          <p>{t('store.welcome').replace('{{name}}', user?.name ?? '')}</p>
        </div>
      </div>

      <div className="buyer-shell">
        <aside className="card buyer-nav" role="tablist" aria-label={t('ui.navigation')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            onClick={() => setTab('profile')}
          >
            <span className="buyer-nav-label">
              <UserRound size={17} />
              <span>{t('store.profile')}</span>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'orders'}
            onClick={() => setTab('orders')}
          >
            <span className="buyer-nav-label">
              <ShoppingBag size={17} />
              <span>{t('store.myOrders')}</span>
            </span>
            {orders.length > 0 && <span className="ds-badge">{orders.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'favorites'}
            onClick={() => setTab('favorites')}
          >
            <span className="buyer-nav-label">
              <Heart size={17} />
              <span>{t('storefront.favorites')}</span>
            </span>
            {favorites.length > 0 && <span className="ds-badge">{favorites.length}</span>}
          </button>
        </aside>

        <div>
          {tab === 'profile' && (
            <article className="card ds-form">
              <div>
                <h3 style={{ margin: 0 }}>{t('store.profile')}</h3>
                <small style={{ color: 'var(--color-text-secondary)' }}>{user?.email}</small>
              </div>
              <form className="ds-form" onSubmit={saveProfile}>
                <div className="ds-form-grid">
                  <Field
                    id="buyer-name"
                    label={t('users.name')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Field
                    id="buyer-phone"
                    label={t('storefront.customerPhone')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <Field
                    id="buyer-street"
                    label={t('storefront.address')}
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                  />
                  <Field
                    id="buyer-city"
                    label={t('storefront.city')}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                {error && <p role="alert">{error}</p>}
                {saved && <p className="ds-note">{t('store.profileSaved')}</p>}
                <div className="ds-form-actions">
                  <Button type="submit" disabled={busy || !isDirty}>
                    {t(busy ? 'common.loading' : 'store.saveProfile')}
                  </Button>
                </div>
              </form>
            </article>
          )}

          {tab === 'orders' && (
            <article className="card ds-form">
              <h3 style={{ margin: 0 }}>{t('store.myOrders')}</h3>
              {!orders.length ? (
                <p className="ds-note">{t('store.noOrders')}</p>
              ) : (
                <div className="ds-form" style={{ gap: '1rem' }}>
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      style={{
                        border: '1px solid var(--color-border)',
                        borderRadius: '14px',
                        padding: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <strong>#{order.id.slice(0, 8)}</strong>
                          <small
                            style={{
                              display: 'block',
                              color: 'var(--color-text-secondary)',
                              fontSize: '0.8rem',
                            }}
                          >
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            }).format(new Date(order.createdAt))}
                          </small>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <strong>{formatAmount(order.total, order.currency, locale)}</strong>
                          <OrderStatusBadge status={order.status} />
                          <OrderPaymentBadge paymentStatus={resolveOrderPaymentStatus(order)} />
                        </div>
                      </div>

                      <OrderTracker status={order.status} paymentCondition={order.paymentCondition} />

                      {order.items.length > 0 && (
                        <div
                          style={{
                            borderTop: '1px solid var(--color-border)',
                            paddingTop: '0.5rem',
                            fontSize: '0.85rem',
                            color: 'var(--color-text-secondary)',
                          }}
                        >
                          {order.items.map((it) => (
                            <div
                              key={it.id}
                              style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}
                            >
                              <span>
                                {it.quantity}x {it.name}
                              </span>
                              <span>{formatAmount(it.total, order.currency, locale)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          )}

          {tab === 'favorites' && (
            <article className="card ds-form">
              <h3 style={{ margin: 0 }}>{t('storefront.favorites')}</h3>
              {!favorites.length ? (
                <p className="ds-note">{t('storefront.noFavorites')}</p>
              ) : (
                <div className="ds-cart-list">
                  {favorites.map((fav) => (
                    <div key={fav.id} className="ds-cart-item">
                      <div>
                        <Link
                          to={store ? `/loja/${store.slug}/produto/${fav.id}` : '#'}
                          style={{ fontWeight: 700, textDecoration: 'none' }}
                        >
                          {fav.name}
                        </Link>
                        {fav.brand && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                            {fav.brand}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="ds-icon"
                        aria-label={t('common.delete')}
                        onClick={() => removeFavorite(fav.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  )
}

export default StorePage
