import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Package,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserRound,
  X,
} from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { Button, Preferences } from '../components/ui/System'
import { StoreBrand } from '../components/ui/StoreBrand'
import { useStoreTabMeta } from '../utils/storeTabMeta'
import { cartStorageKey, favoritesStorageKey } from '../utils/storeKeys'
import { formatAmount } from '../../../shared/monetary'
import { formatSecondaryPrice } from '../../../shared/exchange'
import type { CompanySettings, Currency, Product } from '../../../shared/types'

type PublicProduct = Omit<Product, 'costPrice'>

interface StoredCartItem {
  key: string
  product: PublicProduct
  variantId: string | null
  variantLabel: string | null
  unitPrice: number
  quantity: number
}

export default function StorefrontProductPage() {
  const { slug = '', id = '' } = useParams()
  const { t, language } = useI18n()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [store, setStore] = useState<{
    name: string
    slug: string
    currency: Currency
    settings: CompanySettings
  } | null>(null)
  const [product, setProduct] = useState<PublicProduct | null>(null)
  const [variantId, setVariantId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [photoIndex, setPhotoIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [broken, setBroken] = useState<Record<number, boolean>>({})
  const touchStartX = useRef<number | null>(null)
  const [added, setAdded] = useState(false)
  const [headerHidden, setHeaderHidden] = useState(false)
  const lastScrollY = useRef(0)

  useEffect(() => {
    setHeaderHidden(false)
    lastScrollY.current = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y <= 80) {
        setHeaderHidden(false)
        lastScrollY.current = y
        return
      }
      if (y > lastScrollY.current + 8) {
        setHeaderHidden(true)
        lastScrollY.current = y
      } else if (y < lastScrollY.current - 8) {
        setHeaderHidden(false)
        lastScrollY.current = y
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const cartKey = cartStorageKey(slug, user?.id)
  const favKey = favoritesStorageKey(slug, user?.id)

  const [cartCount, setCartCount] = useState(() => {
    try {
      const raw = localStorage.getItem(cartKey)
      const items: StoredCartItem[] = raw ? JSON.parse(raw) : []
      return items.reduce((sum, i) => sum + i.quantity, 0)
    } catch {
      return 0
    }
  })
  const [isFavorite, setIsFavorite] = useState(() => {
    try {
      const raw = localStorage.getItem(favKey)
      const list: Array<{ id: string }> = raw ? JSON.parse(raw) : []
      return list.some((f) => f.id === id)
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      const raw = localStorage.getItem(cartKey)
      const items: StoredCartItem[] = raw ? JSON.parse(raw) : []
      setCartCount(items.reduce((sum, i) => sum + i.quantity, 0))
    } catch {
      setCartCount(0)
    }
    try {
      const rawFav = localStorage.getItem(favKey)
      const list: Array<{ id: string }> = rawFav ? JSON.parse(rawFav) : []
      setIsFavorite(list.some((f) => f.id === id))
    } catch {
      setIsFavorite(false)
    }
  }, [cartKey, favKey, id])

  useEffect(() => {
    setLoading(true)
    setNotFound(false)
    setPhotoIndex(0)
    setBroken({})
    setQuantity(1)
    setAdded(false)
    Promise.all([api.storefront.get(slug), api.storefront.product(slug, id)])
      .then(([storeData, prodData]) => {
        setStore(storeData.store)
        try { sessionStorage.setItem('sf-loading-brand:' + slug, JSON.stringify({ logo: storeData.store.settings.logoWide || storeData.store.settings.logo, name: storeData.store.name })) } catch { /* storage unavailable */ }
        setProduct(prodData)
        setVariantId(prodData.variants[0]?.id ?? '')
        setLoading(false)
      })
      .catch(() => {
        setNotFound(true)
        setLoading(false)
      })
  }, [slug, id])

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'
  const activeVariant = product?.variants.find((v) => v.id === variantId)
  const displayPrice = activeVariant
    ? activeVariant.price
    : (product?.promoPrice ?? product?.salePrice ?? 0)
  const referencePrice = product ? Math.max(product.marketPrice, product.salePrice) : 0
  const originalPrice = referencePrice > displayPrice ? referencePrice : null
  const discountPct = originalPrice
    ? Math.round(((originalPrice - displayPrice) / originalPrice) * 100)
    : 0

  const whiteLabelStyle = store
    ? ({
        '--color-primary': store.settings.primaryColor || '#244fe1',
        '--color-primary-hover': store.settings.secondaryColor || '#1539b7',
      } as CSSProperties)
    : undefined

  const whatsappDigits = store?.settings.contactInfo.whatsapp.replace(/\D/g, '') ?? ''
  const images = product?.images ?? []
  const currentImage = images[photoIndex]
  const displayName = product ? (product.translations?.[language]?.name || product.name) : ''
  const displayDesc = product
    ? (product.translations?.[language]?.description || product.description)
    : ''
  useStoreTabMeta(
    store ? (displayName ? `${displayName} · ${store.name}` : store.name) : null,
    store?.settings.favicon || store?.settings.logo,
  )

  function toggleFavorite() {
    if (!product) return
    try {
      const raw = localStorage.getItem(favKey)
      const list: Array<{ id: string; name: string; brand: string }> = raw ? JSON.parse(raw) : []
      const exists = list.some((f) => f.id === product.id)
      const next = exists
        ? list.filter((f) => f.id !== product.id)
        : [...list, { id: product.id, name: displayName, brand: product.brand }]
      localStorage.setItem(favKey, JSON.stringify(next))
      setIsFavorite(!exists)
    } catch {
      setIsFavorite(false)
    }
  }

  function addToCart() {
    if (!product) return
    const key = `${product.id}:${activeVariant?.id ?? 'base'}`
    try {
      const raw = localStorage.getItem(cartKey)
      const items: StoredCartItem[] = raw ? JSON.parse(raw) : []
      const existing = items.find((i) => i.key === key)
      const next = existing
        ? items.map((i) => (i.key === key ? { ...i, quantity: i.quantity + quantity } : i))
        : [
            ...items,
            {
              key,
              product,
              variantId: activeVariant?.id ?? null,
              variantLabel: activeVariant ? activeVariant.value : null,
              unitPrice: displayPrice,
              quantity,
            },
          ]
      localStorage.setItem(cartKey, JSON.stringify(next))
      setCartCount(next.reduce((sum, i) => sum + i.quantity, 0))
      setAdded(true)
      setTimeout(() => setAdded(false), 3000)
    } catch {
      setAdded(false)
    }
  }

  const whatsappText = encodeURIComponent(
    `${displayName} (${formatAmount(displayPrice, store?.currency ?? 'PYG', locale)})`,
  )

  const headerStyle: CSSProperties | undefined =
    store?.settings.headerBgColor || store?.settings.headerTextColor
      ? ({
          ...(store.settings.headerBgColor ? { background: store.settings.headerBgColor } : {}),
          ...(store.settings.headerTextColor ? { color: store.settings.headerTextColor } : {}),
        } as CSSProperties)
      : undefined

  if (loading || (!notFound && store?.slug !== slug)) {
    let branding: { logo?: string; name?: string } = {}
    try { branding = JSON.parse(sessionStorage.getItem('sf-loading-brand:' + slug) || '{}') } catch { /* storage unavailable */ }
    const logo = store?.slug === slug ? (store.settings.logoWide || store.settings.logo) : branding.logo
    return <div role="status" aria-live="polite" style={{minHeight:'100dvh',display:'grid',placeItems:'center',background:'#f4f4f5',color:'#52525b',fontSize:14}}>
      <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:18,textAlign:'center',padding:24}}>
        {logo ? <img src={logo} alt={branding.name || store?.name || ''} style={{width:150,maxWidth:'55vw',height:80,objectFit:'contain'}} /> : <strong style={{fontSize:22}}>{branding.name || slug}</strong>}
        <span>{t('common.loading')}</span>
      </div>
    </div>
  }

  return (
    <div className="ds sf-page" data-theme="light" style={whiteLabelStyle}>
      <header className={`sf-header${headerHidden ? ' is-hidden' : ''}`} style={headerStyle}>
        <div className="sf-wrap sf-header-inner">
          <Link className="ds-brand" to={`/loja/${slug}`}>
            <StoreBrand
              name={store?.name ?? t('app.name')}
              logo={store?.settings.logo}
              logoWide={store?.settings.logoWide}
              showStoreName={store?.settings.showStoreName}
            />
          </Link>

          <div className="sf-header-actions">
            <Preferences showTheme={false} />
            <Link
              className="ds-icon"
              to={
                user
                  ? user.role === 'buyer'
                    ? `/loja/${slug}/conta`
                    : '/dashboard'
                  : `/loja/${slug}/entrar`
              }
              aria-label={t('store.profile')}
            >
              <UserRound size={18} />
            </Link>
            <Link className="ds-icon sf-cart-trigger" to={`/loja/${slug}`} aria-label={t('storefront.cart')}>
              <ShoppingCart size={18} />
              {cartCount > 0 && <span className="sf-cart-count">{cartCount}</span>}
            </Link>
          </div>
        </div>
      </header>

      <main className="sf-wrap" style={{ paddingBlock: '1.25rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="ds-page-head">
          <Link className="ds-btn quiet" to={`/loja/${slug}`}>
            <ArrowLeft size={17} />
            {t('storefront.backToStore')}
          </Link>
          {product && (
            <span className="ds-crumb">
              {product.brand || store?.name} · {displayName}
            </span>
          )}
        </div>

        {loading ? (
          <p className="ds-note">{t('common.loading')}</p>
        ) : notFound || !store || !product ? (
          <p role="alert">{t('storefront.notFound')}</p>
        ) : (
          <>
            <article className="sf-detail-card">
              <div className="sf-gallery-row">
                <div className="sf-gallery-col">
                  {images.map((url, idx) => (
                    <button
                      key={url + idx}
                      type="button"
                      aria-pressed={idx === photoIndex}
                      onClick={() => setPhotoIndex(idx)}
                    >
                      {!broken[idx] ? (
                        <img
                          src={url}
                          alt={`${displayName} ${idx + 1}`}
                          onError={() => setBroken((prev) => ({ ...prev, [idx]: true }))}
                        />
                      ) : (
                        <Package size={20} />
                      )}
                    </button>
                  ))}
                </div>

                <div className="sf-card-img">
                  {currentImage && !broken[photoIndex] ? (
                    <img
                      src={currentImage}
                      alt={displayName}
                      style={{ cursor: 'zoom-in' }}
                      onClick={() => setLightboxOpen(true)}
                      onError={() => setBroken((prev) => ({ ...prev, [photoIndex]: true }))}
                    />
                  ) : (
                    <Package size={56} />
                  )}
                  {images.length > 1 && (
                    <div className="ds-thumb-nav">
                      <button
                        type="button"
                        aria-label="<"
                        onClick={() =>
                          setPhotoIndex((i) => (i - 1 + images.length) % images.length)
                        }
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        aria-label=">"
                        onClick={() => setPhotoIndex((i) => (i + 1) % images.length)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="ds-product-info">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  {product.brand && <span className="ds-brand-pill">{product.brand}</span>}
                  {product.sku && (
                    <small style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                      SKU: {product.sku}
                    </small>
                  )}
                </div>

                <h1>{displayName}</h1>

                <div className="ds-price-box">
                  {originalPrice && (
                    <div className="ds-price-old">
                      <s>{formatAmount(originalPrice, store.currency, locale)}</s>
                      <span className="ds-badge active">-{discountPct}%</span>
                    </div>
                  )}
                  <div className="ds-price-main">
                    {formatAmount(displayPrice, store.currency, locale)}
                  </div>
                  {(() => {
                    const sec = formatSecondaryPrice(
                      displayPrice,
                      store.currency,
                      store.settings.exchangeRates,
                      locale,
                    )
                    return sec ? (
                      <small style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                        ≈ {sec}
                      </small>
                    ) : null
                  })()}
                  <div className="ds-stock-pill">
                    <CheckCircle2 size={15} />
                    <span>
                      {product.stock > 0
                        ? t('storefront.inStock').replace('{{count}}', String(product.stock))
                        : t('storefront.outOfStock')}
                    </span>
                  </div>
                </div>

                {displayDesc && (
                  <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.65 }}>
                    {displayDesc}
                  </p>
                )}

                <div className="sf-specs-4">
                  <div className="sf-spec-tile">
                    <strong>{product.brand || '—'}</strong>
                    <span>{t('products.brand')}</span>
                  </div>
                  <div className="sf-spec-tile">
                    <strong>{product.model || '—'}</strong>
                    <span>{t('storefront.model')}</span>
                  </div>
                  <div className="sf-spec-tile">
                    <strong>{product.sku || '—'}</strong>
                    <span>{t('products.sku')}</span>
                  </div>
                  <div className="sf-spec-tile">
                    <strong>{product.stock}</strong>
                    <span>{t('products.stock')}</span>
                  </div>
                </div>

                {product.variants.length > 0 && (
                  <div>
                    <small
                      style={{
                        display: 'block',
                        marginBottom: '0.5rem',
                        color: 'var(--color-text-secondary)',
                        fontWeight: 650,
                      }}
                    >
                      {t('storefront.variants')}
                    </small>
                    <div className="ds-variants" role="group" aria-label={t('storefront.variants')}>
                      {product.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          aria-pressed={variantId === v.id}
                          onClick={() => setVariantId(v.id)}
                        >
                          {v.name}: {v.value}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="ds-buy-actions">
                  <div className="ds-qty" aria-label={t('storefront.quantity')}>
                    <button
                      type="button"
                      aria-label="-"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      -
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      aria-label="+"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    >
                      +
                    </button>
                  </div>

                  <Button className="ds-buy-primary" style={{ borderRadius: '9999px' }} onClick={addToCart}>
                    <ShoppingCart size={18} />
                    {t('storefront.addToCart')}
                  </Button>

                  <button
                    type="button"
                    className="ds-icon"
                    style={{ width: 44, height: 44, borderRadius: '9999px' }}
                    aria-label={t('storefront.favorite')}
                    aria-pressed={isFavorite}
                    onClick={toggleFavorite}
                  >
                    <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {added && <p className="ds-note">{t('storefront.addedToCart')}</p>}

                {whatsappDigits && (
                  <a
                    className="ds-btn secondary"
                    href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ width: '100%', borderRadius: '9999px' }}
                  >
                    <MessageCircle size={18} />
                    {t('storefront.whatsapp')}
                  </a>
                )}

                <div className="ds-trust-list">
                  <span>
                    <ShieldCheck size={16} />
                    {t('storefront.trustWhatsapp')}
                  </span>
                  <span>
                    <Truck size={16} />
                    {t('storefront.trustStore')} · {store.settings.contactInfo.address}
                  </span>
                </div>
              </div>
            </article>

            {Object.keys(product.attributes).length > 0 && (
              <article className="card ds-form">
                <h2>{t('storefront.specsTitle')}</h2>
                <dl className="ds-kv">
                  {Object.entries(product.attributes).map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            )}
          </>
        )}
      </main>
      {lightboxOpen && currentImage && (
        <div
          className="sf-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={displayName}
          tabIndex={-1}
          onClick={() => setLightboxOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setLightboxOpen(false)
            if (e.key === 'ArrowLeft' && images.length > 1) {
              setPhotoIndex((i) => (i - 1 + images.length) % images.length)
            }
            if (e.key === 'ArrowRight' && images.length > 1) {
              setPhotoIndex((i) => (i + 1) % images.length)
            }
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || images.length <= 1) return
            const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current
            touchStartX.current = null
            if (Math.abs(dx) < 40) return
            setPhotoIndex((i) =>
              dx < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length,
            )
          }}
        >
          <div className="sf-lightbox-top" onClick={(e) => e.stopPropagation()}>
            <span>
              {photoIndex + 1} / {images.length}
            </span>
            <button
              type="button"
              className="sf-lightbox-close"
              aria-label={t('common.close')}
              onClick={() => setLightboxOpen(false)}
            >
              <X size={20} />
            </button>
          </div>
          <div className="sf-lightbox-stage" onClick={(e) => e.stopPropagation()}>
            {images.length > 1 && (
              <button
                type="button"
                className="sf-lightbox-arrow left"
                aria-label="<"
                onClick={() => setPhotoIndex((i) => (i - 1 + images.length) % images.length)}
              >
                <ChevronLeft size={24} />
              </button>
            )}
            <img src={currentImage} alt={displayName} />
            {images.length > 1 && (
              <button
                type="button"
                className="sf-lightbox-arrow right"
                aria-label=">"
                onClick={() => setPhotoIndex((i) => (i + 1) % images.length)}
              >
                <ChevronRight size={24} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
