import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Globe2,
  MessageCircle,
  Package,
  Palette,
  Pencil,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  Truck,
  UserRound,
  X,
} from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { Button, Field } from '../components/ui/System'
import { StoreBrand } from '../components/ui/StoreBrand'
import { useStoreTabMeta } from '../utils/storeTabMeta'
import { cartStorageKey, favoritesStorageKey } from '../utils/storeKeys'
import {
  StorefrontEditorModal,
  type StorefrontEditorTab,
} from '../components/storefront/StorefrontEditorModal'
import { formatAmount } from '../../../shared/monetary'
import { formatSecondaryPrice } from '../../../shared/exchange'
import type {
  Category,
  CompanySettings,
  Currency,
  Customer,
  ExchangeRateConfig,
  Language,
  Product,
} from '../../../shared/types'

type PublicProduct = Omit<Product, 'costPrice'>

interface CartItem {
  key: string
  product: PublicProduct
  variantId: string | null
  variantLabel: string | null
  unitPrice: number
  quantity: number
}

function StoreLanguagePicker() {
  const { t, language, setLanguage } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  return <div ref={ref} style={{position:'relative',flexShrink:0}}>
    <button type="button" aria-label={t('common.language')} aria-expanded={open} onClick={() => setOpen(!open)} style={{display:'flex',alignItems:'center',gap:3,border:0,background:'transparent',color:'inherit',padding:'4px',cursor:'pointer',fontSize:12,fontWeight:650}}>
      <Globe2 size={18}/>
    </button>
    {open && <div style={{position:'absolute',top:'calc(100% + 8px)',right:0,zIndex:1000,minWidth:130,background:'var(--color-surface)',color:'var(--color-text)',border:'1px solid var(--color-border)',borderRadius:10,boxShadow:'0 6px 20px #0002',padding:4}}>
      {(['es','pt-BR'] as const).map(value => <button key={value} type="button" aria-pressed={language === value} onClick={() => {setLanguage(value);setOpen(false)}} style={{display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%',gap:8,padding:'9px 8px',border:0,borderRadius:6,background:'transparent',color:'inherit',textAlign:'left',cursor:'pointer',fontSize:13}}>{value === 'es' ? 'Español' : 'Português'}{language === value && <CheckCircle2 size={14}/>}</button>)}
    </div>}
  </div>
}

function StoreProductCard({
  product,
  storeSlug,
  currency,
  exchange,
  locale,
  chosenVariantId,
  isFavorite,
  highlightTag,
  onSelectVariant,
  onToggleFavorite,
  onAddToCart,
  cartQty,
  onUpdateQty,
  onOpenCart,
}: {
  product: PublicProduct
  storeSlug: string
  currency: Currency
  exchange?: ExchangeRateConfig | null
  locale: string
  chosenVariantId: string
  isFavorite: boolean
  highlightTag?: string
  onSelectVariant: (variantId: string) => void
  onToggleFavorite: () => void
  onAddToCart: () => void
  cartQty: number
  onUpdateQty: (delta: number) => void
  onOpenCart: () => void
}) {
  const { t, language } = useI18n()
  const [index, setIndex] = useState(0)
  const [broken, setBroken] = useState<Record<number, boolean>>({})
  const dragStart = useRef<{x:number;y:number}|null>(null)
  const swiped = useRef(false)
  const images = product.images
  const current = images[index]
  const showImage = current && !broken[index]
  const activeVariant = product.variants.find((v) => v.id === chosenVariantId)
  const displayPrice = activeVariant
    ? activeVariant.price
    : (product.promoPrice ?? product.salePrice)
  const referencePrice = Math.max(product.marketPrice, product.salePrice)
  const originalPrice = referencePrice > displayPrice ? referencePrice : null
  const discountPct = originalPrice
    ? Math.round(((originalPrice - displayPrice) / originalPrice) * 100)
    : 0
  const detailUrl = `/loja/${storeSlug}/produto/${product.id}`
  const displayName = product.translations?.[language]?.name || product.name

  return (
    <article className={`sf-card${showImage ? "" : " sf-card-no-image"}`}>
      <style>{`@media(max-width:640px){.sf-card{gap:.4rem!important;padding:.5rem!important}.sf-card .sf-card-img{height:auto!important;min-height:0!important;aspect-ratio:1!important}.sf-card.sf-card-no-image .sf-card-img{aspect-ratio:auto!important;height:64px!important;min-height:0!important;background:transparent!important}.sf-card .sf-card-info{margin-top:.35rem!important}.sf-card h3{font-size:.85rem!important;line-height:1.25!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sf-card .sf-card-sub{font-size:.72rem!important}.sf-card .sf-card-prices strong{font-size:.95rem!important}.sf-card .sf-card-btn{font-size:.72rem!important;padding:.45rem .35rem!important;min-height:36px!important}.sf-section-head .ds-btn{font-size:.75rem!important;white-space:nowrap;padding:.35rem .5rem!important;min-height:32px!important;box-shadow:none!important}.sf-section-head h2{font-size:1.15rem!important}.sf-section-head p{font-size:.85rem!important}}`}</style>
      <div>
        <div className="sf-card-img" style={{touchAction:'pan-y', ...(showImage ? {} : {background:'transparent'})}}>
          <Link
            to={detailUrl}
            draggable={false}
            onPointerDown={e=>{dragStart.current={x:e.clientX,y:e.clientY};swiped.current=false}}
            onPointerUp={e=>{const start=dragStart.current;dragStart.current=null;if(!start||images.length<2)return;const dx=e.clientX-start.x;if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(e.clientY-start.y)){swiped.current=true;setIndex(i=>(i+(dx<0?1:-1)+images.length)%images.length)}}}
            onPointerCancel={()=>{dragStart.current=null}}
            onClick={e=>{if(swiped.current){e.preventDefault();swiped.current=false}}}
            onKeyDown={e=>{if(images.length>1&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();setIndex(i=>(i+(e.key==='ArrowRight'?1:-1)+images.length)%images.length)}}}
            style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}
          >
            {showImage ? (
              <img
                src={current}
                draggable={false}
                alt={displayName}
                onError={() => setBroken((prev) => ({ ...prev, [index]: true }))}
              />
            ) : (
              <Package size={24} />
            )}
          </Link>

          {discountPct > 0 ? (
            <span className="sf-card-tag deal">-{discountPct}%</span>
          ) : highlightTag ? (
            <span className="sf-card-tag is-icon" title={highlightTag} aria-label={highlightTag}>
              <Star size={14} fill="currentColor" />
            </span>
          ) : null}

          <button
            type="button"
            className="ds-icon ds-card-fav"
            aria-label={t('storefront.favorite')}
            aria-pressed={isFavorite}
            onClick={onToggleFavorite}
          >
            <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>

          
        </div>

        <div className="sf-card-info" style={{ marginTop: '0.625rem' }}>
          <h3>
            <Link to={detailUrl}>{displayName}</Link>
          </h3>
          <span className="sf-card-sub">
            {[product.brand, product.model].filter(Boolean).join(' · ') || '—'}
          </span>
          <div className="sf-card-prices">
            <strong>{formatAmount(displayPrice, currency, locale)}</strong>
            {originalPrice && <s>{formatAmount(originalPrice, currency, locale)}</s>}
          </div>
          {(() => {
            const sec = formatSecondaryPrice(displayPrice, currency, exchange, locale)
            return sec ? (
              <small style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                ≈ {sec}
              </small>
            ) : null
          })()}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {product.variants.length > 0 && (
          <div className="ds-variants" role="group" aria-label={t('storefront.variants')}>
            {product.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={chosenVariantId === v.id}
                onClick={() => onSelectVariant(v.id)}
              >
                {v.value}
              </button>
            ))}
          </div>
        )}
        {cartQty > 0 ? (
          <div className="sf-card-cart-row">
            <div className="sf-card-stepper" style={{ background: "#166534", color: "#ffffff", borderColor: "#166534" }} role="group" aria-label={displayName}>
              <button
                type="button"
                aria-label="-"
                onClick={() => onUpdateQty(-1)}
              >
                {cartQty === 1 ? <Trash2 size={14} /> : '−'}
              </button>
              <span>{cartQty}</span>
              <button
                type="button"
                aria-label="+"
                onClick={() => onUpdateQty(1)}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="sf-card-open-cart"
              style={{ color: "#166534", borderColor: "#166534" }}
              title={t('storefront.cart')}
              aria-label={t('storefront.cart')}
              onClick={onOpenCart}
            >
              <ShoppingCart size={16} />
            </button>
          </div>
        ) : (
          <Button className="sf-card-btn" onClick={onAddToCart}>
            <ShoppingCart size={16} />
            {t('storefront.addToCart')}
          </Button>
        )}
      </div>
    </article>
  )
}

type StorefrontReturnState = { query: string; draftQuery: string; categoryId: string; brand: string; onlyFavorites: boolean; searchMode: boolean; scrollY: number }
const storefrontReturnStates = new Map<string, StorefrontReturnState>()
const storefrontCatalogCache = new Map<string, Awaited<ReturnType<typeof api.storefront.get>>>()

export default function StorefrontPage() {
  const { slug = '' } = useParams()
  const [returnState] = useState(() => storefrontReturnStates.get(slug))
  const restorePending = useRef(Boolean(returnState))
  const focusSearchRequested = useRef(false)
  const { t, language } = useI18n()
  const { user, hasPermission } = useAuth()

  const [cachedCatalog] = useState(() => returnState ? storefrontCatalogCache.get(slug) : undefined)
  const [loading, setLoading] = useState(!cachedCatalog)
  const [notFound, setNotFound] = useState(false)
  const [store, setStore] = useState<{
    id: string
    name: string
    slug: string
    country: string
    currency: Currency
    language: Language
    settings: CompanySettings
  } | null>(cachedCatalog?.store ?? null)
  const [categories, setCategories] = useState<Category[]>(cachedCatalog?.categories ?? [])
  const [products, setProducts] = useState<PublicProduct[]>(cachedCatalog?.products ?? [])

  const [query, setQuery] = useState(returnState?.query ?? '')
  const [draftQuery, setDraftQuery] = useState(returnState?.draftQuery ?? '')
  const [categoryId, setCategoryId] = useState(returnState?.categoryId ?? '')
  const [brand, setBrand] = useState(returnState?.brand ?? '')
  const [onlyFavorites, setOnlyFavorites] = useState(returnState?.onlyFavorites ?? false)
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})

  const cartKey = cartStorageKey(slug, user?.id)
  const favKey = favoritesStorageKey(slug, user?.id)
  const loadedCartKeyRef = useRef(cartKey)

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(cartKey)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })
  const [favorites, setFavorites] = useState<Array<{ id: string; name: string; brand: string }>>(
    () => {
      try {
        const raw = localStorage.getItem(favKey)
        return raw ? JSON.parse(raw) : []
      } catch {
        return []
      }
    },
  )
  const [cartOpen, setCartOpen] = useState(false)
  const [searchMode, setSearchMode] = useState(returnState?.searchMode ?? false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [headerHidden, setHeaderHidden] = useState(false)
  const [bannerIndex, setBannerIndex] = useState(0)
  const [promoBarIndex, setPromoBarIndex] = useState(0)
  const [promoSlide, setPromoSlide] = useState(0)
  const [editorTab, setEditorTab] = useState<StorefrontEditorTab | null>(null)
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart')
  const [busy, setBusy] = useState(false)
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null)
  const [createdQuoteId, setCreatedQuoteId] = useState<string | null>(null)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false)
  const [customerQuery, setCustomerQuery] = useState('')
  const [coName, setCoName] = useState('')
  const [coPhone, setCoPhone] = useState('')
  const [coEmail, setCoEmail] = useState('')
  const [coAddress, setCoAddress] = useState('')
  const [coCity, setCoCity] = useState('')
  const cartDialogRef = useRef<HTMLDialogElement>(null)
  const lastScrollY = useRef(0)
  const categoriesTrackRef = useRef<HTMLDivElement>(null)
  const categoryDragRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false })

  function scrollCategories(dir: -1 | 1) {
    const el = categoriesTrackRef.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.75, 280), behavior: 'smooth' })
  }

  useEffect(() => {
    setHeaderHidden(false)
    if (searchMode && !restorePending.current) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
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
  }, [searchMode])

  useEffect(() => {
    let active = true
    const cached = returnState ? storefrontCatalogCache.get(slug) : undefined
    setLoading(!cached)
    setNotFound(false)
    api.storefront
      .get(slug)
      .then((data) => {
        if (!active) return
        storefrontCatalogCache.clear()
        storefrontCatalogCache.set(slug, data)
        setStore(data.store)
        try { sessionStorage.setItem('sf-loading-brand:' + slug, JSON.stringify({ logo: data.store.settings.logoWide || data.store.settings.logo, name: data.store.name })) } catch { /* storage unavailable */ }
        setCategories(data.categories)
        setProducts(data.products)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        if (!cached) setNotFound(true)
        setLoading(false)
      })
    return () => { active = false }
  }, [slug, returnState])

  useEffect(() => {
    loadedCartKeyRef.current = cartKey
    try {
      const rawCart = localStorage.getItem(cartKey)
      setCart(rawCart ? JSON.parse(rawCart) : [])
    } catch {
      setCart([])
    }
    try {
      const rawFav = localStorage.getItem(favKey)
      setFavorites(rawFav ? JSON.parse(rawFav) : [])
    } catch {
      setFavorites([])
    }
  }, [cartKey, favKey])

  useEffect(() => {
    if (loadedCartKeyRef.current !== cartKey) return
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart))
    } catch {
      undefined
    }
  }, [cart, cartKey])

  useEffect(() => {
    if (cartOpen) cartDialogRef.current?.showModal()
    else cartDialogRef.current?.close()
  }, [cartOpen])

  useEffect(() => {
    if (loading || !restorePending.current || !returnState || store?.slug !== slug) return
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: returnState.scrollY, behavior: 'instant' })
      restorePending.current = false
      storefrontReturnStates.delete(slug)
    })
    return () => cancelAnimationFrame(frame)
  }, [loading, returnState, slug, store])

  const brands = useMemo(
    () => [...new Set(products.map((p) => p.brand).filter(Boolean))],
    [products],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      const n = (p.translations?.[language]?.name || p.name).toLowerCase()
      const d = (p.translations?.[language]?.description || p.description).toLowerCase()
      return (
        (!categoryId || p.categoryId === categoryId || p.subcategoryId === categoryId) &&
        (!brand || p.brand === brand) &&
        (!onlyFavorites || favorites.some((f) => f.id === p.id)) &&
        (!q || n.includes(q) || p.brand.toLowerCase().includes(q) || d.includes(q))
      )
    }).sort((a,b) => Number(store?.settings.featuredProducts.includes(b.id) ?? false) - Number(store?.settings.featuredProducts.includes(a.id) ?? false))
  }, [products, categoryId, brand, onlyFavorites, favorites, query, language, store])

  const popularProducts = useMemo(() => {
    if (store?.settings.featuredProducts.length) {
      const selected = products.filter((p) => store.settings.featuredProducts.includes(p.id))
      if (selected.length) return selected.slice(0, 4)
    }
    return products.slice(0, 4)
  }, [products, store])

  const deals = useMemo(() => {
    const discounted = products.filter(
      (p) => (p.promoPrice !== null && p.promoPrice < p.salePrice) || p.marketPrice > p.salePrice,
    )
    return (discounted.length ? discounted : products).slice(0, 4)
  }, [products])

  const locale = language === 'es' ? 'es-PY' : 'pt-BR'

  function toggleFavorite(product: PublicProduct) {
    const displayName = product.translations?.[language]?.name || product.name
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === product.id)
      const next = exists
        ? prev.filter((f) => f.id !== product.id)
        : [...prev, { id: product.id, name: displayName, brand: product.brand }]
      localStorage.setItem(favKey, JSON.stringify(next))
      return next
    })
  }

  function addToCart(product: PublicProduct) {
    const chosenVariantId = selectedVariants[product.id] ?? product.variants[0]?.id ?? null
    const variant = product.variants.find((v) => v.id === chosenVariantId) ?? null
    const unitPrice = variant ? variant.price : (product.promoPrice ?? product.salePrice)
    const key = `${product.id}:${variant?.id ?? 'base'}`

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key)
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i))
      }
      return [
        ...prev,
        {
          key,
          product,
          variantId: variant?.id ?? null,
          variantLabel: variant ? variant.value : null,
          unitPrice,
          quantity: 1,
        },
      ]
    })
  }

  function cartKeyFor(product: PublicProduct) {
    const chosenVariantId = selectedVariants[product.id] ?? product.variants[0]?.id ?? null
    const variant = product.variants.find((v) => v.id === chosenVariantId) ?? null
    return `${product.id}:${variant?.id ?? 'base'}`
  }

  function cartQtyFor(product: PublicProduct) {
    const key = cartKeyFor(product)
    return cart.find((i) => i.key === key)?.quantity ?? 0
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    )
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  async function checkout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!store || !cart.length || busy) return
    setBusy(true)
    setOrderError(null)
    try {
      const order = await api.storefront.checkout(store.slug, {
        customerName: coName.trim(),
        customerPhone: coPhone.trim(),
        customerEmail: coEmail.trim() || undefined,
        customerAddress: coAddress.trim() || undefined,
        customerCity: coCity.trim() || undefined,
        items: cart.map((item) => ({
          productId: item.product.id,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      })
      setCreatedOrderId(order.id.slice(0, 8))
      setCreatedQuoteId(null)
      setCart([])
      setStep('done')
      setCoName('')
      setCoPhone('')
      setCoEmail('')
      setCoAddress('')
      setCoCity('')
      setCustomerPickerOpen(false)
    } catch {
      setOrderError(t('storefront.orderError'))
    } finally {
      setBusy(false)
    }
  }

  async function saveAsQuote() {
    if (!store || !cart.length || busy) return
    if (coName.trim().length < 2 || coPhone.trim().length < 5) {
      setOrderError(t('quotes.customerRequiredForQuote'))
      return
    }
    setBusy(true)
    setOrderError(null)
    try {
      const quote = await api.quotes.createFromCart({
        customerName: coName.trim(),
        customerPhone: coPhone.trim(),
        customerEmail: coEmail.trim() || undefined,
        customerAddress: coAddress.trim() || undefined,
        customerCity: coCity.trim() || undefined,
        items: cart.map((item) => ({
          productId: item.product.id,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      })
      setCreatedQuoteId(quote.id.slice(0, 8))
      setCreatedOrderId(null)
      setCart([])
      setStep('done')
      setCoName('')
      setCoPhone('')
      setCoEmail('')
      setCoAddress('')
      setCoCity('')
      setCustomerPickerOpen(false)
    } catch {
      setOrderError(t('quotes.saveError'))
    } finally {
      setBusy(false)
    }
  }

  const whiteLabelStyle = store
    ? ({
        '--color-primary': store.settings.primaryColor || '#244fe1',
        '--color-primary-hover': store.settings.secondaryColor || '#1539b7',
      } as CSSProperties)
    : undefined

  const whatsappDigits = store?.settings.contactInfo.whatsapp.replace(/\D/g, '') ?? ''
  const activeSections = store?.settings.homepageSections.length
    ? store.settings.homepageSections
    : ['hero', 'featured', 'categories']
  const heroSlides = useMemo(() => {
    if (store?.settings.heroSlides?.length) return store.settings.heroSlides
    const banners = store?.settings.heroBanners ?? []
    if (banners.length > 0) {
      return banners.map((img, idx) => ({
        id: `hero-${idx + 1}`,
        heroBgMode: store?.settings.heroBgMode ?? ('image' as const),
        heroImage: img,
        heroAlign: store?.settings.heroAlign ?? ('left' as const),
        heroScrim: store?.settings.heroScrim ?? ('medium' as const),
        heroKicker: store?.settings.heroKicker ?? null,
        heroTitle: store?.settings.heroTitle ?? null,
        heroSubtitle: store?.settings.heroSubtitle ?? null,
        heroCta: store?.settings.heroCta ?? null,
      }))
    }
    return [
      {
        id: 'hero-1',
        heroBgMode: store?.settings.heroBgMode ?? ('gradient' as const),
        heroImage: null,
        heroAlign: store?.settings.heroAlign ?? ('left' as const),
        heroScrim: store?.settings.heroScrim ?? ('medium' as const),
        heroKicker: store?.settings.heroKicker ?? null,
        heroTitle: store?.settings.heroTitle ?? null,
        heroSubtitle: store?.settings.heroSubtitle ?? null,
        heroCta: store?.settings.heroCta ?? null,
      },
    ]
  }, [store?.settings])
  const activeHero = heroSlides[bannerIndex % heroSlides.length] ?? heroSlides[0]
  const heroAlign = activeHero?.heroAlign ?? 'left'
  const heroBgMode = activeHero?.heroBgMode ?? (activeHero?.heroImage ? 'image' : 'gradient')
  const showBannerImages = heroBgMode === 'image' && Boolean(activeHero?.heroImage)
  const heroProduct = products.find((p) => p.images[0]) ?? products[0]
  useStoreTabMeta(store?.name, store?.settings.favicon || store?.settings.logo)
  const promoSlides = useMemo(() => {
    if (store?.settings.promoSlides?.length) return store.settings.promoSlides
    return [
      {
        id: 'promo-1',
        promoProductId: store?.settings.promoProductId ?? null,
        promoImageMode: store?.settings.promoImageMode ?? 'product',
        promoImage: store?.settings.promoImage ?? null,
        promoBgColor: store?.settings.promoBgColor ?? null,
        promoTextColor: store?.settings.promoTextColor ?? null,
        promoUseGradient: store?.settings.promoUseGradient ?? true,
        promoKicker: store?.settings.promoKicker ?? null,
        promoTitle: store?.settings.promoTitle ?? null,
        promoSub: store?.settings.promoSub ?? null,
        promoCta: store?.settings.promoCta ?? null,
      },
    ]
  }, [store?.settings])
  const activePromo = promoSlides[promoBarIndex % promoSlides.length] ?? promoSlides[0]
  const promoBg = activePromo?.promoBgColor
  const promoUseGradient = activePromo?.promoUseGradient ?? true
  const promoStyle: CSSProperties | undefined =
    promoBg || activePromo?.promoTextColor
      ? ({
          ...(promoBg
            ? {
                background: promoUseGradient
                  ? `linear-gradient(110deg, ${promoBg} 0%, ${store?.settings.secondaryColor || promoBg} 100%)`
                  : promoBg,
              }
            : {}),
          ...(activePromo?.promoTextColor ? { color: activePromo.promoTextColor } : {}),
        } as CSSProperties)
      : undefined
  const promoProduct = useMemo(
    () =>
      activePromo?.promoProductId
        ? (products.find((p) => p.id === activePromo.promoProductId) ?? null)
        : null,
    [products, activePromo?.promoProductId],
  )

  useEffect(() => {
    setPromoBarIndex(0)
  }, [promoSlides.length])

  useEffect(() => {
    if (promoSlides.length <= 1) return
    const timer = window.setInterval(() => {
      setPromoBarIndex((prev) => (prev + 1) % promoSlides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [promoSlides.length])

  useEffect(() => {
    setPromoSlide(0)
  }, [promoProduct?.id])

  useEffect(() => {
    if (!promoProduct || promoProduct.images.length <= 1) return
    const timer = window.setInterval(() => {
      setPromoSlide((prev) => (prev + 1) % promoProduct.images.length)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [promoProduct])
  const canPickCustomer = Boolean(
    store &&
      user &&
      hasPermission('customers.view') &&
      (user.role === 'super_admin' || user.companyId === store.id),
  )
  const canCreateQuote = Boolean(
    store &&
      user &&
      user.role !== 'buyer' &&
      user.role !== 'super_admin' &&
      user.companyId === store.id &&
      hasPermission('quotes.create'),
  )

  useEffect(() => {
    if (!user || user.role !== 'buyer' || !store || user.companyId !== store.id) return
    api.buyer
      .profile()
      .then((p) => {
        setCoName((prev) => prev || p.name)
        setCoPhone((prev) => prev || p.phone)
        setCoEmail((prev) => prev || p.email)
        const addr = p.address ?? {}
        setCoAddress((prev) => prev || addr.street || addr.address || addr.line1 || '')
        setCoCity((prev) => prev || addr.city || '')
      })
      .catch(() => {})
  }, [user, store])

  useEffect(() => {
    if (!cartOpen || step !== 'checkout' || !canPickCustomer || customers.length > 0) return
    api.customers
      .list()
      .then(setCustomers)
      .catch(() => {})
  }, [cartOpen, step, canPickCustomer, customers.length])

  const canCustomize = Boolean(
    store &&
      user &&
      hasPermission('companies.edit') &&
      (user.role === 'super_admin' || user.companyId === store.id),
  )
  const headerStyle: CSSProperties | undefined =
    store?.settings.headerBgColor || store?.settings.headerTextColor
      ? ({
          ...(store.settings.headerBgColor ? { background: store.settings.headerBgColor } : {}),
          ...(store.settings.headerTextColor ? { color: store.settings.headerTextColor } : {}),
        } as CSSProperties)
      : undefined

  useEffect(() => {
    setBannerIndex(0)
  }, [heroSlides.length])

  useEffect(() => {
    if (heroSlides.length <= 1) return
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % heroSlides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [heroSlides.length])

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
    <div className="ds sf-page" data-theme="light" style={whiteLabelStyle} id="sf-top" onClickCapture={(event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest('a')
      if (link?.pathname.startsWith(`/loja/${slug}/produto/`)) {
        storefrontReturnStates.set(slug, { query, draftQuery, categoryId, brand, onlyFavorites, searchMode, scrollY: window.scrollY })
      }
    }}>
      <header className={`sf-header${headerHidden ? ' is-hidden' : ''}`} style={headerStyle}>
        <div className="sf-wrap sf-header-inner">
          <a
            className="ds-brand"
            href="#sf-top"
            onClick={() => {
              storefrontReturnStates.delete(slug)
              setSearchMode(false)
              setOnlyFavorites(false)
              setQuery(''); setDraftQuery('')
              setCategoryId('')
              setBrand('')
            }}
          >
            <StoreBrand
              name={store?.name ?? t('app.name')}
              logo={store?.settings.logo}
              logoWide={store?.settings.logoWide}
              showStoreName={store?.settings.showStoreName}
              hideName={searchMode}
            />
          </a>

          {searchMode && store ? (
            <div className="sf-header-search">
              <div className="ds-search" style={{flex:1,minWidth:0,width:"100%",boxSizing:"border-box"}}>
                <Search size={18} />
                <input
                  type="text"
                  inputMode="search"
                  style={{flex:1,minWidth:0,width:0}}
                  ref={(element) => { if (element && focusSearchRequested.current) { focusSearchRequested.current = false; element.focus({ preventScroll: true }) } }}
                  value={draftQuery}
                  placeholder={t('common.search')}
                  aria-label={t('common.search')}
                  onChange={(e) => setDraftQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setQuery(draftQuery.trim()); e.currentTarget.blur(); window.scrollTo({top:0}); } }}
                />
              <button type="button" className="ds-icon" style={{flexShrink:0,width:34,height:30,minWidth:30,padding:0,background:"transparent",border:0,color:"inherit"}} aria-label={draftQuery.trim() !== query ? t('common.search') : t('common.close')} onClick={() => { if (draftQuery.trim() !== query) { setQuery(draftQuery.trim()); } else { setQuery(''); setDraftQuery(''); } if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo({top:0}); }}>
                {draftQuery.trim() !== query ? 'Ir' : <X size={18}/>}
              </button>
              </div>
            </div>
          ) : (
            <>
              <nav className="sf-nav" aria-label={t('ui.navigation')}>
                <a href="#sf-top">{t('storefront.navHome')}</a>
                <a href="#sf-popular">{t('storefront.navShop')}</a>
                <a href="#sf-categories">{t('storefront.navCategories')}</a>
                <a href="#sf-deals">{t('storefront.navDeals')}</a>
                <a href="#sf-contact">{t('storefront.navContact')}</a>
              </nav>

              <div className="sf-header-actions">
                {canCustomize && (
                  <button
                    type="button"
                    className="ds-icon"
                    aria-label={t('settings.tabHeader')}
                    title={t('settings.tabHeader')}
                    onClick={() => setEditorTab('header')}
                  >
                    <Pencil size={15} />
                  </button>
                )}
                {store && (
                  <button
                    type="button"
                    className="ds-icon"
                    aria-label={t('common.search')}
                    title={t('common.search')}
                    onClick={() => {
                      focusSearchRequested.current = true
                      setOnlyFavorites(false)
                      setSearchMode(true)
                    }}
                  >
                    <Search size={18} />
                  </button>
                )}
                <StoreLanguagePicker />
                {store && (
                  <button
                    type="button"
                    className="ds-icon sf-cart-trigger"
                    aria-label={t('storefront.favorite')}
                    title={t('storefront.favoritesFilter')}
                    onClick={() => {
                      setOnlyFavorites(true)
                      setSearchMode(true)
                    }}
                  >
                    <Heart size={18} fill="none" />
                    {favorites.length > 0 && (
                      <span className="sf-cart-count">{favorites.length}</span>
                    )}
                  </button>
                )}
                {store && (
                  <>
                    <Link
                      className="ds-icon"
                      to={
                        user
                          ? user.role === 'buyer'
                            ? `/loja/${store.slug}/conta`
                            : '/dashboard'
                          : `/loja/${store.slug}/entrar`
                      }
                      aria-label={t('store.profile')}
                      title={t('store.profile')}
                    >
                      <UserRound size={18} />
                    </Link>
                    <button
                      type="button"
                      className="ds-icon sf-cart-trigger"
                      aria-label={t('storefront.cart')}
                      onClick={() => {
                        setStep('cart')
                        setCartOpen(true)
                      }}
                    >
                      <ShoppingCart size={18} />
                      {cartCount > 0 && <span className="sf-cart-count">{cartCount}</span>}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </header>

      <main className="sf-wrap" style={{ flex: 1 }}>
        {loading ? (
          <p className="ds-note" style={{ marginTop: '1.5rem' }}>
            {t('common.loading')}
          </p>
        ) : notFound || !store ? (
          <p role="alert" style={{ marginTop: '1.5rem' }}>
            {t('storefront.notFound')}
          </p>
        ) : searchMode ? (
          <section className="sf-search-layout">
            {mobileFiltersOpen && <button type="button" className="sf-filter-backdrop" aria-label={t('common.close')} onClick={() => setMobileFiltersOpen(false)} />}
            <aside className={`sf-filter-panel${mobileFiltersOpen ? ' is-open' : ''}`}>
              <div className="ds-page-head">
                <strong>{t('common.filter')}</strong>
                
                <button type="button" className="ds-icon sf-filter-heart" aria-label={t('storefront.favoritesFilter')} title={t('storefront.favoritesFilter')} aria-pressed={onlyFavorites} onClick={() => {setOnlyFavorites(v => !v); setMobileFiltersOpen(false); requestAnimationFrame(() => document.getElementById('sf-search-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}}><Heart size={18} fill={onlyFavorites ? 'currentColor' : 'none'}/></button>
                <button type="button" className="sf-filter-close ds-icon" aria-label={t('common.close')} onClick={() => setMobileFiltersOpen(false)}><X size={18}/></button>
              </div>

              {activeSections.includes('categories') && categories.length > 0 && (
                <div className="sf-filter-group">
                  <h3>{t('products.category')}</h3>
                  <button
                    type="button"
                    className="sf-filter-btn"
                    aria-pressed={categoryId === ''}
                    onClick={() => {
                      setCategoryId('')
                      setMobileFiltersOpen(false)
                    }}
                  >
                    {t('storefront.allCategories')}
                  </button>
                  {categories.filter(c => !c.parentId || !categories.some(p => p.id === c.parentId)).map(c => {
                    const children = categories.filter(p => p.parentId === c.id)
                    const selectCategory = (id: string) => { setCategoryId(id); setMobileFiltersOpen(false); requestAnimationFrame(() => document.getElementById('sf-search-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }
                    return children.length ? (
                      <details key={c.id} open={categoryId === c.id || children.some(p => p.id === categoryId) || undefined} onToggle={event => {
                        const section = event.currentTarget
                        const panel = section.closest<HTMLElement>('.sf-filter-panel.is-open')
                        if (!section.open || !panel || !window.matchMedia('(max-width: 960px)').matches) return
                        requestAnimationFrame(() => {
                          if (!section.open || !section.isConnected) return
                          const header = panel.querySelector('.ds-page-head')
                          const bounds = panel.getBoundingClientRect()
                          const top = Math.max(bounds.top, header?.getBoundingClientRect().bottom ?? bounds.top) + 8
                          const rect = section.getBoundingClientRect()
                          if (rect.bottom > bounds.bottom || rect.top < top) {
                            panel.scrollBy({top: rect.top - top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})
                          }
                        })
                      }}>
                        <summary className="sf-filter-btn" style={{cursor:'pointer'}}>{c.name}</summary>
                        <div style={{display:'grid',gap:2,paddingInlineStart:12}}>
                          <button type="button" className="sf-filter-btn" aria-pressed={categoryId === c.id} onClick={() => selectCategory(c.id)}>{t('storefront.allCategories')} · {c.name}</button>
                          {children.map(p => <button key={p.id} type="button" className="sf-filter-btn" aria-pressed={categoryId === p.id} onClick={() => selectCategory(p.id)}>{p.name}</button>)}
                        </div>
                      </details>
                    ) : <button key={c.id} type="button" className="sf-filter-btn" aria-pressed={categoryId === c.id} onClick={() => selectCategory(c.id)}>{c.name}</button>
                  })}                </div>
              )}

              {store?.settings.brandMode !== 'single' && brands.length > 0 && (
                <div className="sf-filter-group">
                  <h3>{t('products.brand')}</h3>
                  <button
                    type="button"
                    className="sf-filter-btn"
                    aria-pressed={brand === ''}
                    onClick={() => {
                      setBrand('')
                      setMobileFiltersOpen(false)
                    }}
                  >
                    {t('storefront.allBrands')}
                  </button>
                  {brands.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className="sf-filter-btn"
                      aria-pressed={brand === b}
                      onClick={() => {
                        setBrand(b)
                        setMobileFiltersOpen(false)
                      }}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}
            </aside>

            <div className="ds-form">
              <div className="sf-section-head" id="sf-search-results">
                <div>
                  <h2>
                    {query.trim() ? `"${query.trim()}"` : t('storefront.navShop')} ({filtered.length})
                  </h2>
                </div>
                {(categoryId || brand || onlyFavorites) && (
                  <button type="button" className="sf-filter-btn" style={{width:'auto', fontSize:'0.8rem'}} onClick={() => {setCategoryId(''); setBrand(''); setOnlyFavorites(false)}}>
                    {language === 'es' ? 'Limpiar filtros' : 'Limpar filtros'}
                  </button>
                )}
                <div className="sf-mobile-filter-fab" style={{display:undefined, padding:0, border:0, background:'transparent', boxShadow:'none', gap:'8px', alignItems:'center'}}>
                  <button type="button" aria-label={t('storefront.cart')} onClick={() => {setStep('cart'); setCartOpen(true)}} style={{position:'relative',display:'grid',placeItems:'center',width:48,height:48,borderRadius:'50%',border:0,background:'var(--color-primary)',color:'#171717',flexShrink:0}}>
                    <ShoppingCart size={21}/>
                    {cartCount > 0 && <span className="sf-cart-count">{cartCount}</span>}
                  </button>
                <button
                  type="button"
                  className="sf-mobile-filter-fab"
                  aria-expanded={mobileFiltersOpen}
                  style={{position:"static",display:"flex",background:"var(--color-primary)",color:"#171717",borderColor:"var(--color-primary)"}}
                  onClick={() => {
                    setMobileFiltersOpen((v) => {
                      const next = !v
                      
                      return next
                    })
                  }}
                >
                  <SlidersHorizontal size={15} />
                  <span>
                    {t('common.filter')}
                    {(categoryId || brand || onlyFavorites)
                      ? ` (${[categoryId, brand, onlyFavorites].filter(Boolean).length})`
                      : ''}
                  </span>
                </button>
                </div>
              </div>

              {!filtered.length ? (
                <p className="ds-empty">{t('ui.empty')}</p>
              ) : (
                <div className="sf-grid-3">
                  {filtered.map((product) => (
                    <StoreProductCard
                      key={'res-' + product.id}
                      product={product}
                      storeSlug={store.slug}
                      currency={store.currency}
                      exchange={store.settings.exchangeRates}
                      locale={locale}
                      chosenVariantId={selectedVariants[product.id] ?? product.variants[0]?.id ?? ''}
                      isFavorite={favorites.some((f) => f.id === product.id)}
                      onSelectVariant={(variantId) =>
                        setSelectedVariants((prev) => ({ ...prev, [product.id]: variantId }))
                      }
                      onToggleFavorite={() => toggleFavorite(product)}
                      onAddToCart={() => addToCart(product)}
                      cartQty={cartQtyFor(product)}
                      onUpdateQty={(delta) => updateQty(cartKeyFor(product), delta)}
                      onOpenCart={() => {
                        setStep('cart')
                        setCartOpen(true)
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <>
            {activeSections.includes('hero') && (
              <section
                className={`sf-hero align-${heroAlign} scrim-${activeHero?.heroScrim ?? 'medium'}${showBannerImages ? ' has-banner' : ''}${heroBgMode === 'solid' ? ' is-solid' : ''}`}
              >
                {canCustomize && (
                  <button
                    type="button"
                    className="sf-edit-btn"
                    aria-label={t('settings.tabHero')}
                    title={t('settings.tabHero')}
                    onClick={() => setEditorTab('hero')}
                  >
                    <Pencil size={15} />
                  </button>
                )}
                {showBannerImages && activeHero?.heroImage && (
                  <>
                    <img
                      className="sf-hero-bg"
                      src={activeHero.heroImage}
                      alt={activeHero.heroTitle || store.name}
                    />
                    <div className="sf-hero-scrim" aria-hidden="true" />
                  </>
                )}
                <div className="sf-hero-copy">
                  <span className="sf-hero-kicker">
                    {activeHero?.heroKicker || t('storefront.heroKicker')}
                  </span>
                  <h1>{activeHero?.heroTitle || store.name}</h1>
                  <p>
                    {activeHero?.heroSubtitle ||
                      `${store.settings.contactInfo.address} · ${store.settings.contactInfo.email}`}
                  </p>
                  <a className="sf-hero-btn" href="#sf-catalog">
                    {activeHero?.heroCta || t('storefront.heroCta')}
                    <ArrowRight size={17} />
                  </a>
                </div>
                {!showBannerImages && heroAlign !== 'center' && (
                  <div className="sf-hero-media">
                    {heroProduct?.images[0] ? (
                      <img src={heroProduct.images[0]} alt={heroProduct.name} />
                    ) : (
                      <Package size={64} />
                    )}
                  </div>
                )}
                {heroSlides.length > 1 && (
                  <div className="sf-hero-controls">
                    <button
                      type="button"
                      className="sf-hero-arrow"
                      aria-label="Anterior"
                      onClick={() =>
                        setBannerIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                      }
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <div className="sf-hero-dots">
                      {heroSlides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          aria-label={`Banner ${idx + 1}`}
                          aria-current={idx === bannerIndex % heroSlides.length}
                          onClick={() => setBannerIndex(idx)}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="sf-hero-arrow"
                      aria-label="Siguiente"
                      onClick={() => setBannerIndex((prev) => (prev + 1) % heroSlides.length)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </section>
            )}

            <section className="sf-benefits">
              <div className="sf-benefit">
                <span className="sf-benefit-icon">
                  <Truck size={20} />
                </span>
                <div>
                  <strong>{t('storefront.benefit1Title')}</strong>
                  <small>{t('storefront.benefit1Sub')}</small>
                </div>
              </div>
              <div className="sf-benefit">
                <span className="sf-benefit-icon">
                  <MessageCircle size={20} />
                </span>
                <div>
                  <strong>{t('storefront.benefit2Title')}</strong>
                  <small>{t('storefront.benefit2Sub')}</small>
                </div>
              </div>
              <div className="sf-benefit">
                <span className="sf-benefit-icon">
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <strong>{t('storefront.benefit3Title')}</strong>
                  <small>{t('storefront.benefit3Sub')}</small>
                </div>
              </div>
              <div className="sf-benefit">
                <span className="sf-benefit-icon">
                  <Clock size={20} />
                </span>
                <div>
                  <strong>{t('storefront.benefit4Title')}</strong>
                  <small>{t('storefront.benefit4Sub')}</small>
                </div>
              </div>
            </section>

            {activeSections.includes('featured') && popularProducts.length > 0 && (
              <section id="sf-popular" className="sf-section">
                <div className="sf-section-head">
                  <div>
                    <h2>{t('storefront.popularTitle')}</h2>
                    <p>{t('storefront.popularSub')}</p>
                  </div>
                  <button
                    type="button"
                    className="ds-btn quiet"
                    onClick={() => {
                      setQuery(''); setDraftQuery('')
                      setCategoryId('')
                      setBrand('')
                      setSearchMode(true)
                    }}
                  >
                    {t('storefront.viewAll')}
                    <ArrowRight size={15} />
                  </button>
                </div>
                <div className="sf-grid-4">
                  {popularProducts.map((product) => (
                    <StoreProductCard
                      key={product.id}
                      product={product}
                      storeSlug={store.slug}
                      currency={store.currency}
                      exchange={store.settings.exchangeRates}
                      locale={locale}
                      chosenVariantId={selectedVariants[product.id] ?? product.variants[0]?.id ?? ''}
                      isFavorite={favorites.some((f) => f.id === product.id)}
                      highlightTag={t('storefront.bestSeller')}
                      onSelectVariant={(variantId) =>
                        setSelectedVariants((prev) => ({ ...prev, [product.id]: variantId }))
                      }
                      onToggleFavorite={() => toggleFavorite(product)}
                      onAddToCart={() => addToCart(product)}
                      cartQty={cartQtyFor(product)}
                      onUpdateQty={(delta) => updateQty(cartKeyFor(product), delta)}
                      onOpenCart={() => {
                        setStep('cart')
                        setCartOpen(true)
                      }}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="sf-promo" style={promoStyle}>
              <style>{`.sf-promo-view-short{display:none}@media(max-width:640px){.sf-promo .sf-promo-view-full{display:none}.sf-promo .sf-promo-view-short{display:inline}.sf-promo .sf-promo-actions>.sf-hero-btn{flex:0 0 64px!important;width:64px!important;min-width:0!important;max-width:64px!important;padding:0 6px!important;gap:4px!important}.sf-promo .sf-promo-actions>.sf-hero-btn svg{width:13px!important;flex-shrink:0}.sf-promo .sf-promo-actions>.sf-card-cart-row{flex:0 0 auto!important;gap:6px!important}.sf-promo .sf-promo-stepper{flex:0 0 auto!important;width:auto!important;gap:8px!important;padding-inline:5px!important}.sf-promo .sf-promo-stepper button{width:30px!important;height:30px!important;min-width:30px!important;flex:0 0 30px!important;border-radius:50%!important;aspect-ratio:1!important;padding:0!important}.sf-promo .sf-promo-stepper{align-items:center!important;justify-content:space-between!important}.sf-promo .sf-promo-open-cart{border-radius:50%!important;flex:0 0 40px!important}}`}</style>
              <style>{`@media(max-width:640px){.sf-promo{padding:1rem!important;gap:.75rem!important;min-height:0!important;height:auto!important;grid-template-rows:auto!important;grid-auto-rows:auto!important}.sf-promo .sf-promo-carousel,.sf-promo .sf-promo-custom-media{min-height:0!important;height:auto!important;width:100%!important;max-width:220px!important;justify-self:center!important}.sf-promo .sf-promo-carousel-frame,.sf-promo .sf-promo-custom-link{min-height:0!important;height:auto!important;max-height:220px!important;aspect-ratio:1!important}.sf-promo .sf-promo-copy{min-height:0!important}.sf-promo .sf-promo-copy h2{font-size:1.15rem!important;line-height:1.25!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sf-promo .sf-promo-desc{font-size:.85rem!important;line-height:1.35!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sf-promo .sf-hero-kicker{font-size:.7rem!important;letter-spacing:.04em!important}.sf-promo .sf-promo-actions{display:flex!important;align-items:stretch!important;gap:.4rem!important;flex-wrap:nowrap!important}.sf-promo .sf-promo-actions>.sf-hero-btn,.sf-promo .sf-promo-actions>.sf-promo-cart-btn,.sf-promo .sf-promo-actions>.sf-card-cart-row{flex:1 1 0!important;min-width:0!important;width:auto!important;margin:0!important;justify-content:center!important;box-sizing:border-box!important;height:40px!important}.sf-promo .sf-promo-actions>.sf-card-cart-row{display:flex!important;align-items:stretch!important;gap:4px!important}.sf-promo .sf-promo-stepper{flex:1;min-width:0;height:40px!important;box-sizing:border-box}.sf-promo .sf-promo-open-cart{height:40px!important;width:40px!important;min-width:32px!important;box-sizing:border-box}.sf-promo .sf-promo-actions>.sf-hero-btn,.sf-promo .sf-promo-actions>.sf-promo-cart-btn{line-height:1.1!important;text-align:center!important}.sf-promo .sf-hero-btn,.sf-promo .sf-promo-cart-btn{font-size:.75rem!important;padding:.5rem .65rem!important;min-height:36px!important}.sf-promo .sf-promo-price strong{font-size:1.15rem!important}}`}</style>
              {canCustomize && (
                <button
                  type="button"
                  className="sf-edit-btn"
                  aria-label={t('settings.tabPromo')}
                  title={t('settings.tabPromo')}
                  onClick={() => setEditorTab('promo')}
                >
                  <Pencil size={15} />
                </button>
              )}
              {promoProduct ? (
                <>
                  {(() => {
                    const promoName = promoProduct.translations?.[language]?.name || promoProduct.name
                    const promoDesc =
                      promoProduct.translations?.[language]?.description || promoProduct.description
                    const currentPrice = promoProduct.promoPrice ?? promoProduct.salePrice
                    const refPrice = Math.max(promoProduct.marketPrice, promoProduct.salePrice)
                    const oldPrice = refPrice > currentPrice ? refPrice : null
                    const discountPct = oldPrice
                      ? Math.round(((oldPrice - currentPrice) / oldPrice) * 100)
                      : 0
                    const useCustomPng =
                      (activePromo.promoImageMode ?? 'product') === 'custom' &&
                      Boolean(activePromo.promoImage)
                    const promoImages = useCustomPng
                      ? [activePromo.promoImage!]
                      : promoProduct.images
                    const activeImg = promoImages[promoSlide % Math.max(promoImages.length, 1)]
                    const fullPromoText = (activePromo.promoSub || promoDesc || '').trim()
                    const isLongPromoText = fullPromoText.length > 130
                    const shortPromoText = isLongPromoText
                      ? `${fullPromoText.slice(0, 130).replace(/\s+\S*$/, '')}...`
                      : fullPromoText

                    return (
                      <>
                        <div className="sf-promo-copy">
                          <span className="sf-hero-kicker">
                            {activePromo.promoKicker || t('storefront.promoKicker')}
                            {discountPct > 0 ? ` · -${discountPct}%` : ''}
                          </span>
                          <h2>{activePromo.promoTitle || promoName}</h2>
                          {fullPromoText && (
                            <p className="sf-promo-desc">
                              {shortPromoText}
                              {isLongPromoText && (
                                <>
                                  {' '}
                                  <Link
                                    className="sf-promo-more"
                                    to={`/loja/${store.slug}/produto/${promoProduct.id}`}
                                  >
                                    {t('storefront.more')}
                                  </Link>
                                </>
                              )}
                            </p>
                          )}
                          <div className="sf-promo-price">
                            <strong>{formatAmount(currentPrice, store.currency, locale)}</strong>
                            {oldPrice && (
                              <s>{formatAmount(oldPrice, store.currency, locale)}</s>
                            )}
                            {promoProduct.brand && <span>· {promoProduct.brand}</span>}
                          </div>
                          <div className="sf-promo-actions">
                            <Link
                              className="sf-hero-btn"
                              to={`/loja/${store.slug}/produto/${promoProduct.id}`}
                            >
                              <span className="sf-promo-view-full">{activePromo.promoCta || t('storefront.viewProduct')}</span><span className="sf-promo-view-short">Ver</span>
                              <ArrowRight size={17} />
                            </Link>
                            {cartQtyFor(promoProduct) > 0 ? (
                              <div className="sf-card-cart-row" style={{ width: 'auto' }}>
                                <div className="sf-promo-stepper" role="group" aria-label={promoName}>
                                  <button
                                    type="button"
                                    aria-label="-"
                                    onClick={() => updateQty(cartKeyFor(promoProduct), -1)}
                                  >
                                    {cartQtyFor(promoProduct) === 1 ? <Trash2 size={14} /> : '−'}
                                  </button>
                                  <span>{cartQtyFor(promoProduct)}</span>
                                  <button
                                    type="button"
                                    aria-label="+"
                                    onClick={() => updateQty(cartKeyFor(promoProduct), 1)}
                                  >
                                    +
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  className="sf-promo-open-cart"
                                  title={t('storefront.cart')}
                                  aria-label={t('storefront.cart')}
                                  onClick={() => {
                                    setStep('cart')
                                    setCartOpen(true)
                                  }}
                                >
                                  <ShoppingCart size={16} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="sf-promo-cart-btn"
                                onClick={() => addToCart(promoProduct)}
                              >
                                <ShoppingCart size={16} />
                                {t('storefront.addToCart')}
                              </button>
                            )}
                          </div>
                        </div>
                        <div
                          className={
                            useCustomPng ? 'sf-promo-custom-media' : 'sf-promo-carousel'
                          }
                          style={{ background: 'transparent', ...(activeImg ? {} : { display: 'none' }) }}
                        >
                          <Link
                            to={`/loja/${store.slug}/produto/${promoProduct.id}`}
                            className={
                              useCustomPng ? 'sf-promo-custom-link' : 'sf-promo-carousel-frame'
                            }
                            style={{ background: 'transparent', border: 'none', boxShadow: 'none', width: '100%', height: 'auto', minHeight: 0, aspectRatio: '1 / 1', display: 'grid', placeItems: 'center', overflow: 'hidden' }}
                          >
                            {activeImg && (
                              <img key={activeImg} src={activeImg} alt={promoName} style={{ width: '100%', height: '100%', minHeight: 0, objectFit: 'contain', background: 'transparent' }} onError={(event) => { event.currentTarget.closest<HTMLElement>('.sf-promo-carousel, .sf-promo-custom-media')?.style.setProperty('display', 'none', 'important') }} />
                            )}
                          </Link>
                        </div>
                      </>
                    )
                  })()}
                </>
              ) : (
                <>
                  <div className="sf-promo-copy">
                    <span className="sf-hero-kicker">
                      {activePromo.promoKicker || t('storefront.promoKicker')}
                    </span>
                    <h2>{activePromo.promoTitle || t('storefront.promoTitle')}</h2>
                    <p>{activePromo.promoSub || t('storefront.promoSub')}</p>
                  </div>
                  {activePromo.promoImage && (
                    <img
                      className="sf-promo-img"
                      src={activePromo.promoImage}
                      alt={activePromo.promoTitle || store.name}
                    />
                  )}
                  <a className="sf-hero-btn" href="#sf-deals">
                    {activePromo.promoCta || t('storefront.promoCta')}
                    <ArrowRight size={17} />
                  </a>
                </>
              )}
              {promoSlides.length > 1 && (
                <div className="sf-promo-dots">
                  {promoSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Promo ${idx + 1}`}
                      aria-current={idx === promoBarIndex % promoSlides.length}
                      onClick={() => setPromoBarIndex(idx)}
                    />
                  ))}
                </div>
              )}
            </section>

            {categories.length > 0 && (
              <section id="sf-categories" className="sf-section">
                <div className="sf-section-head">
                  <h2>{t('categories.title')}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {categoryId && (
                      <Button className="quiet" onClick={() => setCategoryId('')}>
                        {t('storefront.allCategories')}
                      </Button>
                    )}
                    <div className="sf-carousel-arrows">
                      <button
                        type="button"
                        className="sf-carousel-arrow"
                        aria-label={t('storefront.previousSlide')}
                        onClick={() => scrollCategories(-1)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className="sf-carousel-arrow"
                        aria-label={t('storefront.nextSlide')}
                        onClick={() => scrollCategories(1)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                </div>
                <div
                  className="sf-categories-grid"
                  ref={categoriesTrackRef}
                  onPointerDown={(e) => {
                    if (e.pointerType !== 'mouse' || e.button !== 0) return
                    const el = categoriesTrackRef.current
                    if (!el) return
                    categoryDragRef.current = {
                      active: true,
                      startX: e.clientX,
                      scrollLeft: el.scrollLeft,
                      moved: false,
                    }
                  }}
                  onPointerMove={(e) => {
                    const drag = categoryDragRef.current
                    const el = categoriesTrackRef.current
                    if (!drag.active || !el) return
                    const dx = e.clientX - drag.startX
                    if (Math.abs(dx) > 5) drag.moved = true
                    el.scrollLeft = drag.scrollLeft - dx
                  }}
                  onPointerUp={() => {
                    categoryDragRef.current.active = false
                    setTimeout(() => {
                      categoryDragRef.current.moved = false
                    }, 0)
                  }}
                  onPointerCancel={() => {
                    categoryDragRef.current.active = false
                    categoryDragRef.current.moved = false
                  }}
                >
                  {(categories.some((c) => !c.parentId)
                    ? categories.filter((c) => !c.parentId)
                    : categories
                  ).map((c) => {
                    const catName = c.translations?.[language]?.name || c.name
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="sf-category-tile"
                        aria-pressed={categoryId === c.id}
                        onClick={() => {
                          if (categoryDragRef.current.moved) return
                          setCategoryId(c.id)
                          setSearchMode(true)
                        }}
                      >
                        <span className="sf-category-thumb">
                          {c.image ? <img src={c.image} alt={catName} /> : <Tag size={22} />}
                        </span>
                        <span>{catName}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {store?.settings.brandMode !== 'single' && brands.length > 0 && (
              <section id="sf-brands" className="sf-section">
                <div className="sf-section-head">
                  <h2>{t('storefront.shopByBrand')}</h2>
                  {brand && (
                    <Button className="quiet" onClick={() => setBrand('')}>
                      {t('storefront.allBrands')}
                    </Button>
                  )}
                </div>
                <div className="sf-brands">
                  {brands.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className="sf-brand-tile"
                      aria-pressed={brand === b}
                      onClick={() => {
                        setBrand(b)
                        setSearchMode(true)
                      }}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {deals.length > 0 && (
              <section id="sf-deals" className="sf-section">
                <div className="sf-section-head">
                  <div>
                    <h2>{t('storefront.bestDeals')}</h2>
                    <p>{t('storefront.bestDealsSub')}</p>
                  </div>
                </div>
                <div className="sf-grid-4">
                  {deals.map((product) => (
                    <StoreProductCard
                      key={'deal-' + product.id}
                      product={product}
                      storeSlug={store.slug}
                      currency={store.currency}
                      exchange={store.settings.exchangeRates}
                      locale={locale}
                      chosenVariantId={selectedVariants[product.id] ?? product.variants[0]?.id ?? ''}
                      isFavorite={favorites.some((f) => f.id === product.id)}
                      onSelectVariant={(variantId) =>
                        setSelectedVariants((prev) => ({ ...prev, [product.id]: variantId }))
                      }
                      onToggleFavorite={() => toggleFavorite(product)}
                      onAddToCart={() => addToCart(product)}
                      cartQty={cartQtyFor(product)}
                      onUpdateQty={(delta) => updateQty(cartKeyFor(product), delta)}
                      onOpenCart={() => {
                        setStep('cart')
                        setCartOpen(true)
                      }}
                    />
                  ))}
                </div>
              </section>
            )}

            <section id="sf-contact" className="sf-promo">
              <div>
                <h2>{t('storefront.stayConnected')}</h2>
                <p>{t('storefront.stayConnectedSub')}</p>
              </div>
              {whatsappDigits && (
                <a
                  className="sf-hero-btn"
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={18} />
                  {t('storefront.whatsapp')}
                </a>
              )}
            </section>
          </>
        )}
      </main>

      {store && (
        <footer className="sf-footer">
          <style>{`.sf-footer-mobile-categories{display:none}@media(max-width:767px){.sf-footer .sf-footer-grid{gap:12px}.sf-footer{padding-block:16px}.sf-footer .sf-footer-bottom{margin-top:12px;padding-top:10px}.sf-footer .sf-footer-grid ul{margin-block:4px}.sf-footer .sf-footer-grid h4{margin-block:0 4px}.sf-footer-desktop-categories{display:none}.sf-footer-mobile-categories{display:block}.sf-footer-mobile-categories summary{cursor:pointer;font-weight:600}}`}</style>
          <div className="sf-wrap">
            <div className="sf-footer-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                <span className="ds-brand">
                  <StoreBrand
                    name={store.name}
                    logo={store.settings.logo}
                    logoWide={store.settings.logoWide}
                    showStoreName={store.settings.showStoreName}
                    iconSize={20}
                  />
                </span>
                <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)' }}>
                  {store.settings.contactInfo.address}
                </p>
              </div>
              <div>
                <h4>{t('storefront.quickLinks')}</h4>
                <ul>
                  <li>
                    <a href="#sf-top">{t('storefront.navHome')}</a>
                  </li>
                  <li>
                    <a href="#sf-catalog">{t('storefront.navShop')}</a>
                  </li>
                  <li>
                    <Link
                      to={
                        user
                          ? user.role === 'buyer'
                            ? `/loja/${store.slug}/conta`
                            : '/dashboard'
                          : `/loja/${store.slug}/cadastro`
                      }
                    >
                      {user ? t('store.profile') : t('storefront.createAccount')}
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="sf-footer-desktop-categories">{t('storefront.navCategories')}</h4>
                <details className="sf-footer-mobile-categories"><summary>{t('storefront.navCategories')}</summary><ul>
                  {categories.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <a
                        href="#sf-catalog"
                        onClick={() => setCategoryId(c.id)}
                      >
                        {c.name}
                      </a>
                    </li>
                  ))}
                </ul>
</details>
                <div className="sf-footer-desktop-categories"><ul>
                  {categories.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <a
                        href="#sf-catalog"
                        onClick={() => setCategoryId(c.id)}
                      >
                        {c.name}
                      </a>
                    </li>
                  ))}
                </ul>
</div>
              </div>
              <div>
                <h4>{t('storefront.customerService')}</h4>
                <ul>
                  <li>{store.settings.contactInfo.phone}</li>
                  <li>{store.settings.contactInfo.email}</li>
                </ul>
              </div>
            </div>
            <div className="sf-footer-bottom">
              <span>© {new Date().getFullYear()} {store.name}</span>
              <span>{t('app.name')}</span>
            </div>
          </div>
        </footer>
      )}

      <dialog
        ref={cartDialogRef}
        className={`ds-dialog wide sf-cart-dialog${step === 'cart' && cart.length ? ' sf-cart-active' : ''}`}
        aria-label={t('storefront.cart')}
        onClose={() => setCartOpen(false)}
      >
            <style>{`
            .sf-cart-dialog.sf-cart-active[open]{display:flex;flex-direction:column;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:85dvh;overflow:hidden}
            .sf-cart-dialog .ds-dialog-head,.sf-cart-dialog .sf-cart-summary,.sf-cart-dialog .ds-form-actions{flex-shrink:0}
            .sf-cart-dialog .sf-cart-list{min-height:0;overflow-y:auto;overflow-x:hidden;flex:1 1 auto}
            @media(max-width:640px){
              .sf-cart-dialog[open],.sf-cart-dialog.sf-cart-active[open]{position:fixed;inset:12px 0;margin:auto;width:calc(100% - 24px);max-width:calc(100% - 24px);height:fit-content;max-height:calc(100dvh - 24px);border-radius:16px;display:block;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none}
              .sf-cart-dialog[open]::-webkit-scrollbar{display:none}
              .sf-cart-dialog .sf-cart-list{overflow:visible;display:flex;min-height:0}
              .sf-cart-dialog .ds-form,.sf-cart-dialog .ds-form-grid{min-width:0;max-width:100%;box-sizing:border-box}
              .sf-cart-dialog .ds-form-grid{grid-template-columns:minmax(0,1fr)}
            }
            .sf-cart-dialog .sf-cart-item{grid-template-columns:48px minmax(0,1fr);gap:.5rem;padding-block:.6rem}
            .sf-cart-dialog .sf-cart-thumb{width:48px;height:48px;box-sizing:border-box}
            .sf-cart-dialog .sf-cart-bottom{flex-wrap:wrap;gap:.35rem}
            .sf-cart-dialog .sf-cart-price{font-size:.85rem;white-space:normal;overflow-wrap:anywhere}
            .sf-cart-dialog .ds-qty{flex-shrink:0}
            .sf-cart-dialog .ds-qty button{width:30px}
            .sf-cart-dialog .ds-qty span{min-width:24px}
            .sf-cart-dialog .sf-cart-summary dd{margin-inline-start:0;text-align:end;overflow-wrap:anywhere;min-width:0}
            .sf-cart-dialog .sf-cart-title{min-width:0;overflow-wrap:anywhere}
            `}</style>
        <div className="ds-dialog-head">
          <h2>
            {step === 'cart'
              ? `${t('storefront.cart')} (${cartCount})`
              : step === 'checkout'
                ? t('storefront.proceedCheckout')
                : t('storefront.orderSuccessTitle')}
          </h2>
          <button type="button" className="ds-icon" aria-label={t('common.close')} onClick={() => setCartOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {step === 'done' && (createdOrderId || createdQuoteId) ? (
          <div className="ds-form" style={{ textAlign: 'center', alignItems: 'center' }}>
            <CheckCircle2 size={44} color="var(--color-success)" />
            <p style={{ fontWeight: 700 }}>
              {createdQuoteId
                ? t('quotes.createdFromCartSuccess').replace('{{id}}', createdQuoteId.toUpperCase())
                : t('storefront.orderSuccessSub').replace('{{id}}', createdOrderId!)}
            </p>
            {!createdQuoteId && (
              <div className="sf-track" style={{ width: '100%', textAlign: 'left' }}>
                <div className="sf-track-step">
                  <CheckCircle2 size={17} color="var(--color-success)" />
                  <span>{t('storefront.stepReceived')}</span>
                </div>
                <div className="sf-track-step">
                  <Clock size={17} color="var(--color-primary)" />
                  <span>{t('storefront.stepPreparing')}</span>
                </div>
                <div className="sf-track-step" style={{ color: 'var(--color-text-secondary)' }}>
                  <Truck size={17} />
                  <span>{t('storefront.stepDelivery')}</span>
                </div>
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              {createdQuoteId && (
                <Link className="ds-btn secondary" to="/quotes">
                  {t('quotes.viewInPanel')}
                </Link>
              )}
              {!createdQuoteId && !user && store && (
                <Link className="ds-btn secondary" to={`/loja/${store.slug}/cadastro`}>
                  {t('storefront.createAccount')}
                </Link>
              )}
              <Button
                onClick={() => {
                  setCartOpen(false)
                  setStep('cart')
                }}
              >
                {t('storefront.continueShopping')}
              </Button>
            </div>
          </div>
        ) : !cart.length ? (
          <p className="ds-empty" style={{ marginTop: '0.75rem' }}>
            {t('storefront.emptyCart')}
          </p>
        ) : step === 'cart' ? (
          <>

            <div className="sf-cart-list">
              {cart.map((item) => {
                const itemName = item.product.translations?.[language]?.name || item.product.name
                return (
                  <div key={item.key} className="sf-cart-item">
                    <div className="sf-cart-thumb">
                      {item.product.images[0] ? (
                        <img src={item.product.images[0]} alt={itemName} />
                      ) : (
                        <Package size={22} />
                      )}
                    </div>
                    <div className="sf-cart-body">
                      <div className="sf-cart-top">
                        <div className="sf-cart-title">
                          <strong>{itemName}</strong>
                          {item.variantLabel && <small> · {item.variantLabel}</small>}
                        </div>
                        <button
                          type="button"
                          className="ds-icon sf-cart-del"
                          aria-label={t('common.delete')}
                          onClick={() => setCart((prev) => prev.filter((i) => i.key !== item.key))}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="sf-cart-bottom">
                        <strong className="sf-cart-price">
                          {formatAmount(item.unitPrice * item.quantity, store?.currency ?? 'PYG', locale)}
                        </strong>
                        <div className="ds-qty" style={{ height: 30 }}>
                          <button type="button" onClick={() => updateQty(item.key, -1)}>
                            -
                          </button>
                          <span>{item.quantity}</span>
                          <button type="button" onClick={() => updateQty(item.key, 1)}>
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <dl className="sf-cart-summary">
              <div>
                <dt>{t('storefront.subtotal')}</dt>
                <dd>{formatAmount(cartTotal, store?.currency ?? 'PYG', locale)}</dd>
              </div>
              <div>
                <dt>{t('storefront.shipping')}</dt>
                <dd>{t('storefront.shippingFree')}</dd>
              </div>
              <div className="sf-cart-total">
                <dt>{t('storefront.total')}</dt>
                <dd>{formatAmount(cartTotal, store?.currency ?? 'PYG', locale)}</dd>
              </div>
            </dl>

            <div className="ds-form-actions" style={{ marginTop: '0.85rem' }}>
              <Button style={{ width: '100%', justifyContent: 'center' }} onClick={() => setStep('checkout')}>
                {t('storefront.proceedCheckout')}
                <ArrowRight size={17} />
              </Button>
            </div>
          </>
        ) : (
          <form className="ds-form" onSubmit={checkout}>
            <div className="ds-form-grid">
              <div className="ds-form-span">
                <Field
                  id="co-name"
                  name="customerName"
                  label={t('storefront.customerName')}
                  value={coName}
                  onChange={(e) => setCoName(e.target.value)}
                  required
                  action={
                    canPickCustomer ? (
                      <button
                        type="button"
                        className="ds-icon"
                        title={t('storefront.selectCustomer')}
                        aria-label={t('storefront.selectCustomer')}
                        onClick={() => setCustomerPickerOpen((prev) => !prev)}
                      >
                        <UserRound size={17} />
                      </button>
                    ) : undefined
                  }
                />
                {canPickCustomer && customerPickerOpen && (
                  <div className="sf-product-picker" style={{ marginTop: '0.5rem' }}>
                    <label className="ds-search">
                      <Search size={15} />
                      <input
                        type="search"
                        value={customerQuery}
                        placeholder={t('storefront.searchCustomer')}
                        onChange={(e) => setCustomerQuery(e.target.value)}
                      />
                    </label>
                    <ul className="sf-product-picker-list">
                      {customers
                        .filter((c) => {
                          const q = customerQuery.trim().toLowerCase()
                          if (!q) return true
                          return (
                            c.name.toLowerCase().includes(q) ||
                            c.phone.toLowerCase().includes(q) ||
                            c.email.toLowerCase().includes(q)
                          )
                        })
                        .map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setCoName(c.name)
                                setCoPhone(c.phone)
                                setCoEmail(c.email)
                                const addr = c.address ?? {}
                                setCoAddress(
                                  addr.street ||
                                    addr.address ||
                                    addr.line1 ||
                                    [addr.neighborhood, addr.complement].filter(Boolean).join(', '),
                                )
                                setCoCity(addr.city || '')
                                setCustomerPickerOpen(false)
                              }}
                            >
                              <UserRound size={16} />
                              <div>
                                <strong>{c.name}</strong>
                                <small>
                                  {c.phone}
                                  {c.address?.city ? ` · ${c.address.city}` : ''}
                                </small>
                              </div>
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
              <Field
                id="co-phone"
                name="customerPhone"
                label={t('storefront.customerPhone')}
                value={coPhone}
                onChange={(e) => setCoPhone(e.target.value)}
                required
              />
              <Field
                id="co-email"
                name="customerEmail"
                type="email"
                label={t('storefront.customerEmail')}
                value={coEmail}
                onChange={(e) => setCoEmail(e.target.value)}
              />
              <Field
                id="co-addr"
                name="address"
                label={t('storefront.address')}
                value={coAddress}
                onChange={(e) => setCoAddress(e.target.value)}
              />
              <Field
                id="co-city"
                name="city"
                label={t('storefront.city')}
                value={coCity}
                onChange={(e) => setCoCity(e.target.value)}
              />
            </div>

            <div className="ds-price-box">
              <strong>
                {t('storefront.total')}: {formatAmount(cartTotal, store?.currency ?? 'PYG', locale)}
              </strong>
            </div>

            {orderError && <p role="alert">{orderError}</p>}
            <div className="ds-form-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <Button className="quiet" onClick={() => setStep('cart')}>
                {t('common.back')}
              </Button>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {canCreateQuote && (
                  <Button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => void saveAsQuote()}
                  >
                    {t('quotes.saveFromCart')}
                  </Button>
                )}
                <Button type="submit" disabled={busy}>
                  {t(busy ? 'common.loading' : 'storefront.checkout')}
                </Button>
              </div>
            </div>
          </form>
        )}
      </dialog>
      {canCustomize && store && (
        <>
          {!searchMode && (
            <button
              type="button"
              className="sf-customize-fab"
              onClick={() => setEditorTab('general')}
            >
              <Palette size={17} />
              <span>{t('settings.customizeStore')}</span>
            </button>
          )}
          <StorefrontEditorModal
            open={editorTab !== null}
            initialTab={editorTab ?? 'general'}
            companyId={store.id}
            currency={store.currency}
            settings={store.settings}
            products={products}
            onClose={() => setEditorTab(null)}
            onSaved={(nextSettings) =>
              setStore((prev) => (prev ? { ...prev, settings: nextSettings } : prev))
            }
            onProductUpdated={(updatedProd) =>
              setProducts((prev) => prev.map((p) => (p.id === updatedProd.id ? updatedProd : p)))
            }
          />
        </>
      )}
    </div>
  )
}
