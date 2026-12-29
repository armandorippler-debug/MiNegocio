import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { api } from '../../services/api'
import { Button, Field } from '../ui/System'
import { MoneyField } from '../ui/MoneyInput'
import { CurrencyConversionHint } from './CurrencyConversionHint'
import { ImageListEditor, VariantListEditor } from './ProductMediaEditors'
import { toMinorUnits } from '../../../../shared/monetary'
import type {
  Category,
  Currency,
  ExchangeRateConfig,
  Product,
  ProductVariant,
} from '../../../../shared/types'

export function ProductFormView({
  mode,
  product,
  categories,
  currency,
  exchangeRates,
  locale,
  canEditPrice,
  onCancel,
  onSaved,
}: {
  mode: 'create' | 'edit'
  product?: Product
  categories: Category[]
  currency: Currency
  exchangeRates: ExchangeRateConfig | null
  locale: string
  canEditPrice: boolean
  onCancel: () => void
  onSaved: (saved: Product) => void
}) {
  const { t } = useI18n()
  const [step, setStep] = useState(0)

  const [namePt, setNamePt] = useState(product?.translations?.['pt-BR']?.name ?? product?.name ?? '')
  const [nameEs, setNameEs] = useState(product?.translations?.es?.name ?? product?.name ?? '')
  const [brand, setBrand] = useState(product?.brand ?? '')
  const [model, setModel] = useState(product?.model ?? '')
  const [sku, setSku] = useState(product?.sku ?? '')
  const [barcode, setBarcode] = useState(product?.barcode ?? '')
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '')
  const [subcategoryId, setSubcategoryId] = useState(product?.subcategoryId ?? '')

  const [salePrice, setSalePrice] = useState(String(product?.salePrice ?? 0))
  const [promoPrice, setPromoPrice] = useState(
    product?.promoPrice != null ? String(product.promoPrice) : '',
  )
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [status, setStatus] = useState<Product['status']>(product?.status ?? 'published')

  const [variants, setVariants] = useState<ProductVariant[]>(product?.variants ?? [])
  const [lot, setLot] = useState(product?.attributes?.lote ?? '')
  const [expiry, setExpiry] = useState(product?.attributes?.vencimiento ?? '')
  const [sanitaryReg, setSanitaryReg] = useState(product?.attributes?.registroSanitario ?? '')

  const [descPt, setDescPt] = useState(
    product?.translations?.['pt-BR']?.description ?? product?.description ?? '',
  )
  const [descEs, setDescEs] = useState(
    product?.translations?.es?.description ?? product?.description ?? '',
  )
  const [images, setImages] = useState<string[]>(product?.images ?? [])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDirty =
    mode === 'create'
      ? Boolean(namePt.trim() || nameEs.trim())
      : namePt !== (product?.translations?.['pt-BR']?.name ?? product?.name ?? '') ||
        nameEs !== (product?.translations?.es?.name ?? product?.name ?? '') ||
        brand !== (product?.brand ?? '') ||
        model !== (product?.model ?? '') ||
        sku !== (product?.sku ?? '') ||
        barcode !== (product?.barcode ?? '') ||
        categoryId !== (product?.categoryId ?? '') ||
        subcategoryId !== (product?.subcategoryId ?? '') ||
        (canEditPrice &&
          (salePrice !== String(product?.salePrice ?? 0) ||
            promoPrice !== (product?.promoPrice != null ? String(product.promoPrice) : ''))) ||
        stock !== String(product?.stock ?? 0) ||
        status !== (product?.status ?? 'draft') ||
        JSON.stringify(variants) !== JSON.stringify(product?.variants ?? []) ||
        lot !== (product?.attributes?.lote ?? '') ||
        expiry !== (product?.attributes?.vencimiento ?? '') ||
        sanitaryReg !== (product?.attributes?.registroSanitario ?? '') ||
        descPt !== (product?.translations?.['pt-BR']?.description ?? product?.description ?? '') ||
        descEs !== (product?.translations?.es?.description ?? product?.description ?? '') ||
        JSON.stringify(images) !== JSON.stringify(product?.images ?? [])

  const mainCategories = categories.filter((c) => !c.parentId)
  const subcategories = categories.filter((c) => c.parentId && c.parentId === categoryId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const primaryName = nameEs.trim() || namePt.trim()
    if (!primaryName) return
    setBusy(true)
    setError(null)
    try {
      const attrs: Record<string, string> = {}
      if (lot.trim()) attrs.lote = lot.trim()
      if (expiry.trim()) attrs.vencimiento = expiry.trim()
      if (sanitaryReg.trim()) attrs.registroSanitario = sanitaryReg.trim()

      const basePayload = {
        name: primaryName,
        brand: brand.trim(),
        model: model.trim(),
        sku: sku.trim(),
        barcode: barcode.trim() || null,
        categoryId,
        subcategoryId: subcategoryId || null,
        description: descEs.trim() || descPt.trim(),
        images,
        variants,
        attributes: attrs,
        translations: {
          'pt-BR': { name: namePt.trim() || primaryName, description: descPt.trim() },
          es: { name: nameEs.trim() || primaryName, description: descEs.trim() },
        },
        ...(canEditPrice
          ? {
              salePrice: Math.max(0, Math.round(Number(salePrice) || 0)),
              promoPrice: promoPrice.trim()
                ? Math.max(0, Math.round(Number(promoPrice) || 0))
                : null,
            }
          : {}),
      }
      const nextStock = Math.max(0, Math.round(Number(stock) || 0))

      let saved: Product
      if (mode === 'create') {
        saved = await api.products.create(basePayload)
        if (nextStock > 0 || status !== 'draft') {
          try {
            saved = await api.products.update(saved.id, { stock: nextStock, status })
          } catch {
            // Se o usuário não tiver permissão de edição, mantém rascunho/estoque 0
          }
        }
      } else {
        saved = await api.products.update(product!.id, {
          ...basePayload,
          stock: nextStock,
          status,
        })
      }
      onSaved(saved)
    } catch {
      setError(t('products.saveError'))
    } finally {
      setBusy(false)
    }
  }

  const steps = [
    t('products.step1'),
    t('products.step2'),
    t('products.step3'),
    t('products.step4'),
  ]
  const showStep = (idx: number) => mode === 'edit' || step === idx

  return (
    <div className="ds-form" style={{ gap: '1rem' }}>
      <div className="ds-page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Button className="quiet" onClick={onCancel}>
            <ArrowLeft size={16} />
            {t('products.backToList')}
          </Button>
          <h2 style={{ margin: 0 }}>
            {mode === 'create' ? t('products.create') : product?.name}
          </h2>
        </div>
      </div>

      {mode === 'create' && (
        <div className="sf-editor-tabs" role="tablist">
          {steps.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={step === idx}
              onClick={() => setStep(idx)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <form className="ds-form" onSubmit={handleSubmit}>
        {showStep(0) && (
          <section className="card ds-form">
            <h3 style={{ margin: 0 }}>{t('products.step1')}</h3>
            <div className="ds-form-grid">
              <Field
                id="pf-name-pt"
                label={t('products.namePt')}
                value={namePt}
                onChange={(e) => setNamePt(e.target.value)}
                required={!nameEs.trim()}
              />
              <Field
                id="pf-name-es"
                label={t('products.nameEs')}
                value={nameEs}
                onChange={(e) => setNameEs(e.target.value)}
                required={!namePt.trim()}
              />
              <Field
                id="pf-brand"
                label={t('products.brand')}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
              <Field
                id="pf-model"
                label={t('products.model')}
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
              <Field
                id="pf-sku"
                label={t('products.sku')}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
              <Field
                id="pf-barcode"
                label={t('products.barcode')}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
              />
              <div className="ds-field">
                <label htmlFor="pf-cat">{t('products.mainCategory')}</label>
                <div>
                  <select
                    id="pf-cat"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value)
                      setSubcategoryId('')
                    }}
                  >
                    <option value="">—</option>
                    {mainCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="pf-subcat">{t('products.subcategory')}</label>
                <div>
                  <select
                    id="pf-subcat"
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    disabled={!subcategories.length}
                  >
                    <option value="">—</option>
                    {subcategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>
        )}

        {showStep(1) && (
          <section className="card ds-form">
            <h3 style={{ margin: 0 }}>{t('products.step2')}</h3>
            <div className="ds-form-grid" style={{ alignItems: 'start' }}>
              {canEditPrice && (
                <div>
                  <MoneyField
                    id="pf-price"
                    label={t('products.price')}
                    currency={currency}
                    valueMinor={Number(salePrice) || 0}
                    onChangeMinor={(m) => setSalePrice(String(m ?? 0))}
                    required
                  />
                  <CurrencyConversionHint
                    amountMinor={Number(salePrice) || 0}
                    baseCurrency={currency}
                    exchange={exchangeRates}
                    locale={locale}
                    onApplyBaseMajor={(val) =>
                      setSalePrice(String(toMinorUnits(Number(val), currency)))
                    }
                  />
                </div>
              )}
              {canEditPrice && (
                <MoneyField
                  id="pf-promo"
                  label={t('products.promoPrice')}
                  currency={currency}
                  valueMinor={promoPrice.trim() ? Number(promoPrice) || 0 : null}
                  onChangeMinor={(m) => setPromoPrice(m !== null ? String(m) : '')}
                  allowEmpty
                />
              )}
              <Field
                id="pf-stock"
                label={t('products.stock')}
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
              />
              <div className="ds-field">
                <label htmlFor="pf-status">{t('products.status')}</label>
                <div>
                  <select
                    id="pf-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Product['status'])}
                  >
                    <option value="draft">{t('products.draft')}</option>
                    <option value="published">{t('products.published')}</option>
                    <option value="archived">{t('products.archived')}</option>
                  </select>
                </div>
              </div>
            </div>
          </section>
        )}

        {showStep(2) && (
          <section className="card ds-form">
            <h3 style={{ margin: 0 }}>{t('products.step3')}</h3>
            <VariantListEditor
              variants={variants}
              productId={product?.id}
              defaultPrice={Number(salePrice) || 0}
              currency={currency}
              onChange={setVariants}
            />
            <div className="ds-form-grid-3">
              <Field
                id="pf-lot"
                label={t('products.lot')}
                value={lot}
                onChange={(e) => setLot(e.target.value)}
              />
              <Field
                id="pf-exp"
                type="date"
                label={t('products.expiry')}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
              <Field
                id="pf-san"
                label={t('products.sanitaryReg')}
                value={sanitaryReg}
                onChange={(e) => setSanitaryReg(e.target.value)}
              />
            </div>
          </section>
        )}

        {showStep(3) && (
          <section className="card ds-form">
            <h3 style={{ margin: 0 }}>{t('products.step4')}</h3>
            <div className="ds-form-grid">
              <div className="ds-field">
                <label htmlFor="pf-desc-pt">{t('products.descPt')}</label>
                <div>
                  <textarea
                    id="pf-desc-pt"
                    rows={4}
                    value={descPt}
                    onChange={(e) => setDescPt(e.target.value)}
                  />
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor="pf-desc-es">{t('products.descEs')}</label>
                <div>
                  <textarea
                    id="pf-desc-es"
                    rows={4}
                    value={descEs}
                    onChange={(e) => setDescEs(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <ImageListEditor idPrefix="pf-imgs" images={images} onChange={setImages} />
          </section>
        )}

        {error && <p role="alert">{error}</p>}

        <div className="ds-form-actions" style={{ justifyContent: 'space-between' }}>
          <Button className="quiet" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {mode === 'create' && step > 0 && (
              <Button className="secondary" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft size={16} />
                {t('products.prevStep')}
              </Button>
            )}
            {mode === 'create' && step < steps.length - 1 ? (
              <Button
                onClick={() => setStep((s) => s + 1)}
                disabled={step === 0 && !namePt.trim() && !nameEs.trim()}
              >
                {t('products.nextStep')}
                <ArrowRight size={16} />
              </Button>
            ) : (
              <Button type="submit" disabled={busy || !isDirty}>
                {t(busy ? 'common.loading' : mode === 'create' ? 'common.create' : 'common.save')}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
