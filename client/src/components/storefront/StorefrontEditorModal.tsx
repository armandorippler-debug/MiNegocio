import { useEffect, useRef, useState } from 'react'
import { Crop, Plus, Search, X } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { api } from '../../services/api'
import { Button, Field } from '../ui/System'
import { MoneyField } from '../ui/MoneyInput'
import { LogoInput } from '../ui/LogoInput'
import { BannerCropper } from './BannerCropper'
import { formatAmount, fromMinorUnits, toMinorUnits } from '../../../../shared/monetary'
import type {
  CompanySettings,
  Currency,
  HeroSlide,
  Product,
  PromoSlide,
} from '../../../../shared/types'

function buildInitialHeroSlides(settings: CompanySettings): HeroSlide[] {
  if (settings.heroSlides?.length) {
    return settings.heroSlides.map((s, idx) => ({
      ...s,
      id: s.id || `hero-${idx + 1}`,
      heroBgMode: s.heroBgMode ?? (s.heroImage ? 'image' : 'gradient'),
      heroAlign: s.heroAlign ?? 'left',
      heroScrim: s.heroScrim ?? 'medium',
    }))
  }
  const banners = settings.heroBanners ?? []
  if (banners.length > 0) {
    return banners.map((img, idx) => ({
      id: `hero-${idx + 1}`,
      heroBgMode: settings.heroBgMode ?? 'image',
      heroImage: img,
      heroAlign: settings.heroAlign ?? 'left',
      heroScrim: settings.heroScrim ?? 'medium',
      heroKicker: settings.heroKicker ?? null,
      heroTitle: settings.heroTitle ?? null,
      heroSubtitle: settings.heroSubtitle ?? null,
      heroCta: settings.heroCta ?? null,
    }))
  }
  return [
    {
      id: 'hero-1',
      heroBgMode: settings.heroBgMode ?? 'gradient',
      heroImage: null,
      heroAlign: settings.heroAlign ?? 'left',
      heroScrim: settings.heroScrim ?? 'medium',
      heroKicker: settings.heroKicker ?? null,
      heroTitle: settings.heroTitle ?? null,
      heroSubtitle: settings.heroSubtitle ?? null,
      heroCta: settings.heroCta ?? null,
    },
  ]
}

function buildInitialSlides(settings: CompanySettings): PromoSlide[] {
  if (settings.promoSlides?.length) {
    return settings.promoSlides.map((s, idx) => ({
      ...s,
      id: s.id || `promo-${idx + 1}`,
      promoUseGradient: s.promoUseGradient ?? true,
      promoImageMode: s.promoImageMode ?? 'product',
    }))
  }
  return [
    {
      id: 'promo-1',
      promoProductId: settings.promoProductId ?? null,
      promoImageMode: settings.promoImageMode ?? 'product',
      promoImage: settings.promoImage ?? null,
      promoBgColor: settings.promoBgColor ?? null,
      promoTextColor: settings.promoTextColor ?? null,
      promoUseGradient: settings.promoUseGradient ?? true,
      promoKicker: settings.promoKicker ?? null,
      promoTitle: settings.promoTitle ?? null,
      promoSub: settings.promoSub ?? null,
      promoCta: settings.promoCta ?? null,
    },
  ]
}

export type StorefrontEditorTab = 'general' | 'header' | 'hero' | 'promo'

interface StorefrontEditorModalProps {
  open: boolean
  initialTab: StorefrontEditorTab
  companyId: string
  currency: Currency
  settings: CompanySettings
  products: Array<Omit<Product, 'costPrice'>>
  onClose: () => void
  onSaved: (nextSettings: CompanySettings) => void
  onProductUpdated?: (updated: Omit<Product, 'costPrice'>) => void
}

export function StorefrontEditorModal({
  open,
  initialTab,
  companyId,
  currency,
  settings,
  products,
  onClose,
  onSaved,
  onProductUpdated,
}: StorefrontEditorModalProps) {
  const { t, language } = useI18n()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState<StorefrontEditorTab>(initialTab)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [primaryColor, setPrimaryColor] = useState(settings.primaryColor || '#244fe1')
  const [secondaryColor, setSecondaryColor] = useState(settings.secondaryColor || '#1539b7')
  const [sections, setSections] = useState<string[]>(
    settings.homepageSections.length ? settings.homepageSections : ['hero', 'featured', 'categories'],
  )
  const [brandMode, setBrandMode] = useState<'multi' | 'single'>(settings.brandMode ?? 'multi')
  const [featuredIds, setFeaturedIds] = useState<string[]>(settings.featuredProducts ?? [])

  const [logo, setLogo] = useState(settings.logo ?? '')
  const [logoWide, setLogoWide] = useState(settings.logoWide ?? '')
  const [favicon, setFavicon] = useState(settings.favicon ?? '')
  const [showStoreName, setShowStoreName] = useState(settings.showStoreName ?? true)
  const [headerBgColor, setHeaderBgColor] = useState(settings.headerBgColor ?? '')
  const [headerTextColor, setHeaderTextColor] = useState(settings.headerTextColor ?? '')

  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(() => buildInitialHeroSlides(settings))
  const [activeHeroIdx, setActiveHeroIdx] = useState(0)
  const [cropHeroOpen, setCropHeroOpen] = useState(false)

  const [promoSlides, setPromoSlides] = useState<PromoSlide[]>(() => buildInitialSlides(settings))
  const [activePromoIdx, setActivePromoIdx] = useState(0)
  const [promoPriceDrafts, setPromoPriceDrafts] = useState<Record<string, string>>({})
  const [promoProductQuery, setPromoProductQuery] = useState('')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (!open) {
      dialogRef.current?.close()
      return
    }
    setPrimaryColor(settings.primaryColor || '#244fe1')
    setSecondaryColor(settings.secondaryColor || '#1539b7')
    setSections(
      settings.homepageSections.length
        ? settings.homepageSections
        : ['hero', 'featured', 'categories'],
    )
    setBrandMode(settings.brandMode ?? 'multi')
    setFeaturedIds(settings.featuredProducts ?? [])
    setLogo(settings.logo ?? '')
    setLogoWide(settings.logoWide ?? '')
    setFavicon(settings.favicon ?? '')
    setShowStoreName(settings.showStoreName ?? true)
    setHeaderBgColor(settings.headerBgColor ?? '')
    setHeaderTextColor(settings.headerTextColor ?? '')
    setHeroSlides(buildInitialHeroSlides(settings))
    setActiveHeroIdx(0)
    setCropHeroOpen(false)
    const initialSlides = buildInitialSlides(settings)
    setPromoSlides(initialSlides)
    setActivePromoIdx(0)
    const drafts: Record<string, string> = {}
    for (const p of products) {
      if (p.promoPrice != null) drafts[p.id] = String(fromMinorUnits(p.promoPrice, currency))
    }
    setPromoPriceDrafts(drafts)
    setPromoProductQuery('')
    setError(null)
    const initHero = buildInitialHeroSlides(settings)
    const initSections = settings.homepageSections.length
      ? settings.homepageSections
      : ['hero', 'featured', 'categories']
    setInitialSnapshot(
      JSON.stringify({
        primaryColor: settings.primaryColor || '#244fe1',
        secondaryColor: settings.secondaryColor || '#1539b7',
        sections: initSections,
        brandMode: settings.brandMode ?? 'multi',
        featuredIds: settings.featuredProducts ?? [],
        logo: settings.logo ?? '',
        logoWide: settings.logoWide ?? '',
        favicon: settings.favicon ?? '',
        showStoreName: settings.showStoreName ?? true,
        headerBgColor: settings.headerBgColor ?? '',
        headerTextColor: settings.headerTextColor ?? '',
        heroSlides: initHero,
        promoSlides: initialSlides,
        promoPriceDrafts: drafts,
      }),
    )
    dialogRef.current?.showModal()
  }, [open, settings, products, currency])

  const [initialSnapshot, setInitialSnapshot] = useState('')
  const currentSnapshot = JSON.stringify({
    primaryColor,
    secondaryColor,
    sections,
    brandMode,
    featuredIds,
    logo,
    logoWide,
    favicon,
    showStoreName,
    headerBgColor,
    headerTextColor,
    heroSlides,
    promoSlides,
    promoPriceDrafts,
  })
  const isDirty = Boolean(initialSnapshot) && currentSnapshot !== initialSnapshot

  const activeHero = heroSlides[activeHeroIdx] ?? heroSlides[0]
  const activePromo = promoSlides[activePromoIdx] ?? promoSlides[0]

  function updateActiveHero(patch: Partial<HeroSlide>) {
    setHeroSlides((prev) =>
      prev.map((slide, idx) => (idx === activeHeroIdx ? { ...slide, ...patch } : slide)),
    )
  }

  function updateActivePromo(patch: Partial<PromoSlide>) {
    setPromoSlides((prev) =>
      prev.map((slide, idx) => (idx === activePromoIdx ? { ...slide, ...patch } : slide)),
    )
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const normalizedHeroSlides: HeroSlide[] = heroSlides.map((s, idx) => ({
        id: s.id || `hero-${idx + 1}`,
        heroBgMode: s.heroBgMode ?? (s.heroImage ? 'image' : 'gradient'),
        heroImage: s.heroImage?.trim() || null,
        heroAlign: s.heroAlign ?? 'left',
        heroScrim: s.heroScrim ?? 'medium',
        heroKicker: s.heroKicker?.trim() || null,
        heroTitle: s.heroTitle?.trim() || null,
        heroSubtitle: s.heroSubtitle?.trim() || null,
        heroCta: s.heroCta?.trim() || null,
      }))
      const firstHero = normalizedHeroSlides[0]
      const normalizedSlides: PromoSlide[] = promoSlides.map((s, idx) => ({
        id: s.id || `promo-${idx + 1}`,
        promoProductId: s.promoProductId || null,
        promoImageMode: s.promoImageMode ?? 'product',
        promoImage: s.promoImage?.trim() || null,
        promoBgColor: s.promoBgColor || null,
        promoTextColor: s.promoTextColor || null,
        promoUseGradient: s.promoUseGradient ?? true,
        promoKicker: s.promoKicker?.trim() || null,
        promoTitle: s.promoTitle?.trim() || null,
        promoSub: s.promoSub?.trim() || null,
        promoCta: s.promoCta?.trim() || null,
      }))
      const firstPromo = normalizedSlides[0]
      const updated = await api.companies.setStorefront(companyId, {
        primaryColor,
        secondaryColor,
        homepageSections: sections.length ? sections : ['hero'],
        brandMode,
        featuredProducts: featuredIds,
        logo: logo.trim() ? logo.trim() : null,
        logoWide: logoWide.trim() ? logoWide.trim() : null,
        favicon: favicon.trim() ? favicon.trim() : null,
        showStoreName,
        headerBgColor: headerBgColor || null,
        headerTextColor: headerTextColor || null,
        heroSlides: normalizedHeroSlides,
        heroBgMode: firstHero?.heroBgMode ?? 'gradient',
        heroBanners: normalizedHeroSlides
          .map((s) => s.heroImage)
          .filter((img): img is string => Boolean(img)),
        heroAlign: firstHero?.heroAlign ?? 'left',
        heroScrim: firstHero?.heroScrim ?? 'medium',
        heroKicker: firstHero?.heroKicker ?? null,
        heroTitle: firstHero?.heroTitle ?? null,
        heroSubtitle: firstHero?.heroSubtitle ?? null,
        heroCta: firstHero?.heroCta ?? null,
        promoSlides: normalizedSlides,
        promoBgColor: firstPromo?.promoBgColor ?? null,
        promoTextColor: firstPromo?.promoTextColor ?? null,
        promoUseGradient: firstPromo?.promoUseGradient ?? true,
        promoKicker: firstPromo?.promoKicker ?? null,
        promoTitle: firstPromo?.promoTitle ?? null,
        promoSub: firstPromo?.promoSub ?? null,
        promoCta: firstPromo?.promoCta ?? null,
        promoImage: firstPromo?.promoImage ?? null,
        promoProductId: firstPromo?.promoProductId ?? null,
        promoImageMode: firstPromo?.promoImageMode ?? 'product',
      })
      const productIdsToSync = new Set(
        normalizedSlides.map((s) => s.promoProductId).filter((id): id is string => Boolean(id)),
      )
      for (const prodId of productIdsToSync) {
        const selectedProd = products.find((p) => p.id === prodId)
        if (!selectedProd) continue
        const trimmed = (promoPriceDrafts[prodId] ?? '').trim()
        const parsed = trimmed ? Number(trimmed) : NaN
        const nextPromoPrice =
          trimmed && Number.isFinite(parsed) && parsed > 0 ? toMinorUnits(parsed, currency) : null
        if (nextPromoPrice !== (selectedProd.promoPrice ?? null)) {
          const updatedProd = await api.products.update(prodId, {
            promoPrice: nextPromoPrice,
          })
          onProductUpdated?.(updatedProd)
        }
      }
      onSaved(updated.settings)
      onClose()
    } catch {
      setError(t('settings.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ds-dialog sf-editor-dialog"
      aria-label={t('settings.customizeStore')}
      onClose={onClose}
    >
      <div className="ds-dialog-head">
        <h2>{t('settings.customizeStore')}</h2>
        <button type="button" className="ds-icon" aria-label={t('common.close')} onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      <div className="sf-editor-tabs" role="tablist">
        {(
          [
            ['general', 'settings.tabGeneral'],
            ['header', 'settings.tabHeader'],
            ['hero', 'settings.tabHero'],
            ['promo', 'settings.tabPromo'],
          ] as const
        ).map(([key, labelKey]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {t(labelKey)}
          </button>
        ))}
      </div>

      <form className="ds-form" onSubmit={handleSave}>
        {tab === 'general' && (
          <>
            <div className="ds-field">
              <label htmlFor="ed-preset">{t('settings.segmentPreset')}</label>
              <div>
                <select
                  id="ed-preset"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value === 'beauty') {
                      setPrimaryColor('#8046d8')
                      setSecondaryColor('#5620a3')
                    } else if (e.target.value === 'tech') {
                      setPrimaryColor('#008676')
                      setSecondaryColor('#00594e')
                    } else if (e.target.value === 'default') {
                      setPrimaryColor('#244fe1')
                      setSecondaryColor('#1539b7')
                    }
                  }}
                >
                  <option value="">—</option>
                  <option value="default">{t('settings.presetDefault')}</option>
                  <option value="beauty">{t('settings.presetBeauty')}</option>
                  <option value="tech">{t('settings.presetTech')}</option>
                </select>
              </div>
            </div>
            <div className="sf-editor-colors">
              <div className="ds-field">
                <label htmlFor="ed-primary">{t('settings.primaryColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-primary"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                  />
                  <span>{primaryColor}</span>
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="ed-secondary">{t('settings.secondaryColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-secondary"
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                  />
                  <span>{secondaryColor}</span>
                </div>
              </div>
            </div>
            <LogoInput
              id="ed-favicon"
              label={t('settings.faviconLabel')}
              value={favicon}
              onChange={setFavicon}
            />
            <div className="sf-editor-block">
              <span className="sf-editor-label">{t('settings.brandMode')}</span>
              <div className="sf-editor-tabs" role="radiogroup" aria-label={t('settings.brandMode')} style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  role="radio"
                  aria-selected={brandMode === 'multi'}
                  aria-checked={brandMode === 'multi'}
                  onClick={() => setBrandMode('multi')}
                >
                  {t('settings.brandModeMulti')}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-selected={brandMode === 'single'}
                  aria-checked={brandMode === 'single'}
                  onClick={() => setBrandMode('single')}
                >
                  {t('settings.brandModeSingle')}
                </button>
              </div>
            </div>
            <h4>{t('settings.sections')}</h4>
            <ul className="sf-check-row">
              {[
                ['hero', 'settings.sectionHero'],
                ['featured', 'settings.sectionFeatured'],
                ['categories', 'settings.sectionCategories'],
              ].map(([key, labelKey]) => (
                <li key={key}>
                  <label className="permission-item">
                    <input
                      type="checkbox"
                      checked={sections.includes(key)}
                      onChange={() =>
                        setSections((prev) =>
                          prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key],
                        )
                      }
                    />
                    <span>{t(labelKey)}</span>
                  </label>
                </li>
              ))}
            </ul>
            {products.length > 0 && (
              <>
                <h4>{t('settings.featuredProducts')}</h4>
                <ul className="permission-list" style={{ maxHeight: '125px', overflowY: 'auto' }}>
                  {products.map((p) => (
                    <li key={p.id}>
                      <label className="permission-item">
                        <input
                          type="checkbox"
                          checked={featuredIds.includes(p.id)}
                          onChange={() =>
                            setFeaturedIds((prev) =>
                              prev.includes(p.id)
                                ? prev.filter((id) => id !== p.id)
                                : [...prev, p.id],
                            )
                          }
                        />
                        <span>{p.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}

        {tab === 'header' && (
          <>
            <LogoInput id="ed-logo" label={t('settings.logoUrl')} value={logo} onChange={setLogo} />
            <LogoInput
              id="ed-logo-wide"
              label={t('settings.logoWideUrl')}
              value={logoWide}
              onChange={setLogoWide}
              wide
            />
            <label className="permission-item">
              <input
                type="checkbox"
                checked={showStoreName}
                onChange={(e) => setShowStoreName(e.target.checked)}
              />
              <span>{t('settings.showStoreName')}</span>
            </label>
            <div className="sf-editor-colors">
              <div className="ds-field">
                <label htmlFor="ed-header-bg">{t('settings.headerBgColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-header-bg"
                    type="color"
                    value={headerBgColor || '#ffffff'}
                    onChange={(e) => setHeaderBgColor(e.target.value)}
                  />
                  <span>{headerBgColor || '—'}</span>
                  {headerBgColor && (
                    <button
                      type="button"
                      className="ds-icon"
                      aria-label={t('settings.resetColor')}
                      title={t('settings.resetColor')}
                      onClick={() => setHeaderBgColor('')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="ed-header-text">{t('settings.headerTextColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-header-text"
                    type="color"
                    value={headerTextColor || '#101f42'}
                    onChange={(e) => setHeaderTextColor(e.target.value)}
                  />
                  <span>{headerTextColor || '—'}</span>
                  {headerTextColor && (
                    <button
                      type="button"
                      className="ds-icon"
                      aria-label={t('settings.resetColor')}
                      title={t('settings.resetColor')}
                      onClick={() => setHeaderTextColor('')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'hero' && activeHero && (
          <>
            <div className="sf-subtabs">
              {heroSlides.map((slide, idx) => (
                <div key={slide.id} className="sf-subtab">
                  <button
                    type="button"
                    aria-selected={idx === activeHeroIdx}
                    onClick={() => {
                      setActiveHeroIdx(idx)
                      setCropHeroOpen(false)
                    }}
                  >
                    {t('settings.heroTabItem').replace('{{n}}', String(idx + 1))}
                  </button>
                  {heroSlides.length > 1 && (
                    <button
                      type="button"
                      className="sf-subtab-del"
                      aria-label={t('common.delete')}
                      onClick={() => {
                        setHeroSlides((prev) => prev.filter((_, i) => i !== idx))
                        setActiveHeroIdx((prev) =>
                          prev >= heroSlides.length - 1 ? Math.max(0, heroSlides.length - 2) : prev,
                        )
                        setCropHeroOpen(false)
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
              {heroSlides.length < 10 && (
                <button
                  type="button"
                  className="sf-subtab-add"
                  onClick={() => {
                    const nextIdx = heroSlides.length
                    setHeroSlides((prev) => [
                      ...prev,
                      {
                        id: `hero-${Date.now()}`,
                        heroBgMode: 'gradient',
                        heroAlign: 'left',
                        heroScrim: 'medium',
                      },
                    ])
                    setActiveHeroIdx(nextIdx)
                    setCropHeroOpen(false)
                  }}
                >
                  <Plus size={13} />
                  <span>{t('settings.addHeroSlide')}</span>
                </button>
              )}
            </div>
            <div className="sf-editor-grid">
              <div className="ds-field">
                <label htmlFor="ed-hero-bg">{t('settings.heroBgMode')}</label>
                <div>
                  <select
                    id="ed-hero-bg"
                    value={activeHero.heroBgMode ?? 'gradient'}
                    onChange={(e) =>
                      updateActiveHero({
                        heroBgMode: e.target.value as 'gradient' | 'solid' | 'image',
                      })
                    }
                  >
                    <option value="gradient">{t('settings.heroBgGradient')}</option>
                    <option value="solid">{t('settings.heroBgSolid')}</option>
                    <option value="image">{t('settings.heroBgImage')}</option>
                  </select>
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="ed-hero-align">{t('settings.heroAlign')}</label>
                <div>
                  <select
                    id="ed-hero-align"
                    value={activeHero.heroAlign ?? 'left'}
                    onChange={(e) =>
                      updateActiveHero({
                        heroAlign: e.target.value as 'left' | 'center' | 'right',
                      })
                    }
                  >
                    <option value="left">{t('settings.alignLeft')}</option>
                    <option value="center">{t('settings.alignCenter')}</option>
                    <option value="right">{t('settings.alignRight')}</option>
                  </select>
                </div>
              </div>
              <Field
                id="ed-hero-kicker"
                label={t('settings.heroKickerLabel')}
                placeholder={t('storefront.heroKicker')}
                value={activeHero.heroKicker ?? ''}
                onChange={(e) => updateActiveHero({ heroKicker: e.target.value })}
              />
              <Field
                id="ed-hero-cta"
                label={t('settings.heroCtaLabel')}
                placeholder={t('storefront.heroCta')}
                value={activeHero.heroCta ?? ''}
                onChange={(e) => updateActiveHero({ heroCta: e.target.value })}
              />
              <Field
                id="ed-hero-title"
                label={t('settings.heroTitleLabel')}
                value={activeHero.heroTitle ?? ''}
                onChange={(e) => updateActiveHero({ heroTitle: e.target.value })}
              />
              <Field
                id="ed-hero-sub"
                label={t('settings.heroSubtitleLabel')}
                value={activeHero.heroSubtitle ?? ''}
                onChange={(e) => updateActiveHero({ heroSubtitle: e.target.value })}
              />
              <div className="ds-field">
                <label htmlFor="ed-hero-scrim">{t('settings.heroScrimLabel')}</label>
                <div>
                  <select
                    id="ed-hero-scrim"
                    value={activeHero.heroScrim ?? 'medium'}
                    onChange={(e) =>
                      updateActiveHero({
                        heroScrim: e.target.value as 'light' | 'medium' | 'strong',
                      })
                    }
                  >
                    <option value="light">{t('settings.scrimLight')}</option>
                    <option value="medium">{t('settings.scrimMedium')}</option>
                    <option value="strong">{t('settings.scrimStrong')}</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="ds-banner-manager">
              <LogoInput
                id="ed-hero-image"
                label={t('settings.heroImageLabel')}
                value={activeHero.heroImage ?? ''}
                onChange={(next) => {
                  updateActiveHero({
                    heroImage: next,
                    ...(next.trim() ? { heroBgMode: 'image' } : {}),
                  })
                  setCropHeroOpen(false)
                }}
                wide
              />
              <span className="sf-field-hint">{t('settings.heroBannersHint')}</span>
              {activeHero.heroImage?.trim() && (
                <div className="sf-banner-add-actions">
                  <Button className="quiet" onClick={() => setCropHeroOpen((prev) => !prev)}>
                    <Crop size={15} />
                    {t('settings.cropBanner')}
                  </Button>
                </div>
              )}
              {cropHeroOpen && activeHero.heroImage?.trim() && (
                <BannerCropper
                  src={activeHero.heroImage}
                  onCancel={() => setCropHeroOpen(false)}
                  onApply={(cropped) => {
                    updateActiveHero({ heroImage: cropped, heroBgMode: 'image' })
                    setCropHeroOpen(false)
                  }}
                />
              )}
            </div>
          </>
        )}

        {tab === 'promo' && activePromo && (
          <>
            <div className="sf-subtabs">
              {promoSlides.map((slide, idx) => (
                <div key={slide.id} className="sf-subtab">
                  <button
                    type="button"
                    aria-selected={idx === activePromoIdx}
                    onClick={() => setActivePromoIdx(idx)}
                  >
                    {t('settings.promoTabItem').replace('{{n}}', String(idx + 1))}
                  </button>
                  {promoSlides.length > 1 && (
                    <button
                      type="button"
                      className="sf-subtab-del"
                      aria-label={t('common.delete')}
                      onClick={() => {
                        setPromoSlides((prev) => prev.filter((_, i) => i !== idx))
                        setActivePromoIdx((prev) =>
                          prev >= promoSlides.length - 1 ? Math.max(0, promoSlides.length - 2) : prev,
                        )
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
              {promoSlides.length < 10 && (
                <button
                  type="button"
                  className="sf-subtab-add"
                  onClick={() => {
                    const nextIdx = promoSlides.length
                    setPromoSlides((prev) => [
                      ...prev,
                      {
                        id: `promo-${Date.now()}`,
                        promoUseGradient: true,
                        promoImageMode: 'product',
                      },
                    ])
                    setActivePromoIdx(nextIdx)
                  }}
                >
                  <Plus size={13} />
                  <span>{t('settings.addPromo')}</span>
                </button>
              )}
            </div>
            <div className="sf-product-picker">
              <h4>{t('settings.promoProductLabel')}</h4>
              <label className="ds-search">
                <Search size={16} />
                <input
                  type="search"
                  value={promoProductQuery}
                  placeholder={t('settings.promoProductSearch')}
                  onChange={(e) => setPromoProductQuery(e.target.value)}
                />
              </label>
              <ul className="sf-product-picker-list">
                <li>
                  <button
                    type="button"
                    aria-selected={!activePromo.promoProductId}
                    onClick={() => updateActivePromo({ promoProductId: null })}
                  >
                    <span>{t('settings.promoProductNone')}</span>
                  </button>
                </li>
                {products
                  .filter((p) => {
                    const q = promoProductQuery.trim().toLowerCase()
                    if (!q) return true
                    return (
                      p.name.toLowerCase().includes(q) ||
                      p.brand.toLowerCase().includes(q) ||
                      p.sku.toLowerCase().includes(q)
                    )
                  })
                  .map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        aria-selected={activePromo.promoProductId === p.id}
                        onClick={() => {
                          updateActivePromo({ promoProductId: p.id })
                          setPromoPriceDrafts((prev) =>
                            prev[p.id] !== undefined
                              ? prev
                              : {
                                  ...prev,
                                  [p.id]:
                                    p.promoPrice != null
                                      ? String(fromMinorUnits(p.promoPrice, currency))
                                      : '',
                                },
                          )
                        }}
                      >
                        {p.images[0] && <img src={p.images[0]} alt={p.name} />}
                        <div>
                          <strong>{p.name}</strong>
                          {p.brand && <small>{p.brand}</small>}
                        </div>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
            {activePromo.promoProductId &&
              (() => {
                const prodId = activePromo.promoProductId
                const selectedProd = products.find((p) => p.id === prodId)
                if (!selectedProd) return null
                const locale = language === 'es' ? 'es-PY' : 'pt-BR'
                return (
                  <div className="sf-promo-price-field">
                    <MoneyField
                      id="ed-promo-price"
                      label={t('settings.promoPriceLabel')}
                      currency={currency}
                      valueMinor={
                        promoPriceDrafts[prodId]
                          ? toMinorUnits(Number(promoPriceDrafts[prodId]), currency)
                          : null
                      }
                      onChangeMinor={(m) =>
                        setPromoPriceDrafts((prev) => ({
                          ...prev,
                          [prodId]: m !== null ? String(fromMinorUnits(m, currency)) : '',
                        }))
                      }
                      allowEmpty
                    />
                    <span className="sf-field-hint">
                      {t('settings.promoPriceHint').replace(
                        '{{price}}',
                        formatAmount(selectedProd.salePrice, currency, locale),
                      )}
                    </span>
                  </div>
                )
              })()}
            <div className="sf-editor-colors">
              <div className="ds-field">
                <label htmlFor="ed-promo-bg">{t('settings.promoBgColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-promo-bg"
                    type="color"
                    value={activePromo.promoBgColor || primaryColor}
                    onChange={(e) => updateActivePromo({ promoBgColor: e.target.value })}
                  />
                  <span>{activePromo.promoBgColor || '—'}</span>
                  {activePromo.promoBgColor && (
                    <button
                      type="button"
                      className="ds-icon"
                      aria-label={t('settings.resetColor')}
                      title={t('settings.resetColor')}
                      onClick={() => updateActivePromo({ promoBgColor: null })}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="ed-promo-text">{t('settings.promoTextColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id="ed-promo-text"
                    type="color"
                    value={activePromo.promoTextColor || '#ffffff'}
                    onChange={(e) => updateActivePromo({ promoTextColor: e.target.value })}
                  />
                  <span>{activePromo.promoTextColor || '—'}</span>
                  {activePromo.promoTextColor && (
                    <button
                      type="button"
                      className="ds-icon"
                      aria-label={t('settings.resetColor')}
                      title={t('settings.resetColor')}
                      onClick={() => updateActivePromo({ promoTextColor: null })}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <label className="permission-item">
              <input
                type="checkbox"
                checked={activePromo.promoUseGradient ?? true}
                onChange={(e) => updateActivePromo({ promoUseGradient: e.target.checked })}
              />
              <span>{t('settings.promoUseGradient')}</span>
            </label>
            {activePromo.promoProductId && (
              <div className="ds-field">
                <label htmlFor="ed-promo-img-mode">{t('settings.promoImageModeLabel')}</label>
                <div>
                  <select
                    id="ed-promo-img-mode"
                    value={activePromo.promoImageMode ?? 'product'}
                    onChange={(e) =>
                      updateActivePromo({ promoImageMode: e.target.value as 'product' | 'custom' })
                    }
                  >
                    <option value="product">{t('settings.promoImageModeProduct')}</option>
                    <option value="custom">{t('settings.promoImageModeCustom')}</option>
                  </select>
                </div>
              </div>
            )}
            <LogoInput
              id="ed-promo-img"
              label={t('settings.promoImageLabel')}
              value={activePromo.promoImage ?? ''}
              onChange={(next) =>
                updateActivePromo({
                  promoImage: next,
                  ...(next.trim() && activePromo.promoProductId
                    ? { promoImageMode: 'custom' }
                    : {}),
                })
              }
            />
            <div className="sf-editor-grid">
              <Field
                id="ed-promo-kicker"
                label={t('settings.heroKickerLabel')}
                placeholder={t('storefront.promoKicker')}
                value={activePromo.promoKicker ?? ''}
                onChange={(e) => updateActivePromo({ promoKicker: e.target.value })}
              />
              <Field
                id="ed-promo-cta"
                label={t('settings.heroCtaLabel')}
                placeholder={t('storefront.promoCta')}
                value={activePromo.promoCta ?? ''}
                onChange={(e) => updateActivePromo({ promoCta: e.target.value })}
              />
              <Field
                id="ed-promo-title"
                label={t('settings.heroTitleLabel')}
                placeholder={t('storefront.promoTitle')}
                value={activePromo.promoTitle ?? ''}
                onChange={(e) => updateActivePromo({ promoTitle: e.target.value })}
              />
              <Field
                id="ed-promo-sub"
                label={t('settings.heroSubtitleLabel')}
                placeholder={t('storefront.promoSub')}
                value={activePromo.promoSub ?? ''}
                onChange={(e) => updateActivePromo({ promoSub: e.target.value })}
              />
            </div>
          </>
        )}

        {error && <p role="alert">{error}</p>}
        <div className="ds-form-actions">
          <Button className="quiet" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={busy || !isDirty}>
            {t(busy ? 'common.loading' : 'common.save')}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
