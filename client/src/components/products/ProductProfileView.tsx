import { useState } from 'react'
import { ArrowLeft, Package, Pencil, Trash2 } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { Badge, Button } from '../ui/System'
import { formatAmount } from '../../../../shared/monetary'
import { formatSecondaryPrice } from '../../../../shared/exchange'
import type { Category, Currency, ExchangeRateConfig, Product } from '../../../../shared/types'

export function ProductProfileView({
  product,
  categories,
  currency,
  exchangeRates,
  locale,
  canEdit,
  canDelete,
  onBack,
  onEdit,
  onDelete,
}: {
  product: Product
  categories: Category[]
  currency: Currency
  exchangeRates: ExchangeRateConfig | null
  locale: string
  canEdit: boolean
  canDelete: boolean
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t, language } = useI18n()
  const [photoIdx, setPhotoIdx] = useState(0)

  const displayName = product.translations?.[language]?.name || product.name
  const displayDesc = product.translations?.[language]?.description || product.description
  const activePrice = product.promoPrice ?? product.salePrice
  const secondaryPrice = formatSecondaryPrice(activePrice, currency, exchangeRates, locale)
  const categoryName = categories.find((c) => c.id === product.categoryId)?.name ?? '—'
  const subcategoryName = categories.find((c) => c.id === product.subcategoryId)?.name ?? '—'
  const currentImg = product.images[photoIdx]

  return (
    <div className="ds-form mn-product-profile" style={{ gap: '1rem' }}>
      <style>{`
        @media(max-width:640px){
          .mn-product-profile{min-width:0;max-width:100%}
          .mn-product-profile .ds-page-head{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:.5rem;min-width:0}
          .mn-product-profile .ds-page-head .ds-btn{width:auto;min-width:40px;min-height:40px;padding:.5rem;flex-shrink:0}
          .mn-product-profile .mn-action-label{display:none}
          .mn-product-profile .mn-profile-actions{flex-wrap:nowrap!important;gap:.4rem!important}
          .mn-product-profile .mn-profile-card{grid-template-columns:minmax(0,1fr)!important;gap:1rem!important;min-width:0;max-width:100%;box-sizing:border-box;padding:.75rem .375rem}
          .mn-product-profile .mn-profile-card > div{min-width:0}
          .mn-product-profile .mn-main-photo{width:100%;max-width:260px;box-sizing:border-box;align-self:center}
          .mn-product-profile .mn-thumbnails{justify-content:center}
          .mn-product-profile h2{font-size:1.05rem;line-height:1.3;overflow-wrap:anywhere}
          .mn-product-profile .mn-profile-price{font-size:1.35rem!important}
          .mn-product-profile .ds-kv dt{font-size:.75rem;line-height:1.35}
          .mn-product-profile .ds-kv dd{font-size:.875rem;line-height:1.35;font-weight:500}
          .mn-product-profile .mn-profile-description strong{font-size:.8rem!important;font-weight:600}
          .mn-product-profile .mn-profile-description p{font-size:.875rem;line-height:1.5;font-weight:400;overflow-wrap:anywhere}
          .mn-product-profile .ds-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem}
          .mn-product-profile .ds-kv > div{min-width:0;overflow-wrap:anywhere}
          .mn-product-profile .ds-kv dd{margin-inline-start:0}
        }
      `}</style>
      <div className="ds-page-head">
        <Button className="quiet" onClick={onBack} aria-label={t('products.backToList')} title={t('products.backToList')}>
          <ArrowLeft size={16} />
          <span className="mn-action-label">{t('products.backToList')}</span>
        </Button>
        <div className="mn-profile-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Badge status={product.status === 'published' ? 'active' : 'pending'} />
          {canEdit && (
            <Button className="secondary" onClick={onEdit} aria-label={t('products.editProduct')} title={t('products.editProduct')}>
              <Pencil size={15} />
              <span className="mn-action-label">{t('products.editProduct')}</span>
            </Button>
          )}
          {canDelete && (
            <Button className="danger" onClick={onDelete} aria-label={t('common.delete')} title={t('common.delete')}>
              <Trash2 size={15} />
              <span className="mn-action-label">{t('common.delete')}</span>
            </Button>
          )}
        </div>
      </div>

      <div
        className="card mn-profile-card"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="mn-main-photo"
            style={{
              aspectRatio: '1 / 1',
              borderRadius: '14px',
              border: '1px solid var(--color-border)',
              background: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              overflow: 'hidden',
              padding: '0.75rem',
            }}
          >
            {currentImg ? (
              <img
                src={currentImg}
                alt={displayName}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <Package size={56} style={{ color: 'var(--color-muted)' }} />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mn-thumbnails" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setPhotoIdx(i)}
                  style={{
                    width: 56,
                    height: 56,
                    padding: '0.2rem',
                    borderRadius: '10px',
                    border:
                      i === photoIdx
                        ? '2px solid var(--color-primary)'
                        : '1px solid var(--color-border)',
                    background: '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <img
                    src={img}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ds-form" style={{ gap: '0.875rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              {product.brand && <span className="ds-brand-pill">{product.brand}</span>}
              {product.model && <span className="ds-badge">{product.model}</span>}
            </div>
            <h2 style={{ margin: 0 }}>{displayName}</h2>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.625rem', flexWrap: 'wrap' }}>
              <strong className="mn-profile-price" style={{ fontSize: '1.5rem' }}>
                {formatAmount(activePrice, currency, locale)}
              </strong>
              {product.promoPrice != null && product.promoPrice < product.salePrice && (
                <s style={{ color: 'var(--color-text-secondary)' }}>
                  {formatAmount(product.salePrice, currency, locale)}
                </s>
              )}
            </div>
            {secondaryPrice && (
              <small style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                ≈ {secondaryPrice}
              </small>
            )}
          </div>

          <dl className="ds-kv">
            <div>
              <dt>{t('products.sku')}</dt>
              <dd>{product.sku || '—'}</dd>
            </div>
            <div>
              <dt>{t('products.barcode')}</dt>
              <dd>{product.barcode || '—'}</dd>
            </div>
            <div>
              <dt>{t('products.category')}</dt>
              <dd>{categoryName}</dd>
            </div>
            <div>
              <dt>{t('products.subcategory')}</dt>
              <dd>{subcategoryName}</dd>
            </div>
            <div>
              <dt>{t('products.stock')}</dt>
              <dd>{product.stock}</dd>
            </div>
            <div>
              <dt>{t('products.status')}</dt>
              <dd>{t(`products.${product.status}`)}</dd>
            </div>
          </dl>

          {product.variants.length > 0 && (
            <div>
              <strong style={{ display: 'block', fontSize: 'var(--text-sm)', marginBottom: '0.35rem' }}>
                {t('products.variantsTitle')}
              </strong>
              <div className="ds-perm-pills">
                {product.variants.map((v) => (
                  <span key={v.id} className="ds-badge">
                    {v.name}: {v.value} ({formatAmount(v.price, currency, locale)})
                  </span>
                ))}
              </div>
            </div>
          )}

          {(product.attributes?.lote ||
            product.attributes?.vencimiento ||
            product.attributes?.registroSanitario) && (
            <dl className="ds-kv">
              {product.attributes.lote && (
                <div>
                  <dt>{t('products.lot')}</dt>
                  <dd>{product.attributes.lote}</dd>
                </div>
              )}
              {product.attributes.vencimiento && (
                <div>
                  <dt>{t('products.expiry')}</dt>
                  <dd>{product.attributes.vencimiento}</dd>
                </div>
              )}
              {product.attributes.registroSanitario && (
                <div>
                  <dt>{t('products.sanitaryReg')}</dt>
                  <dd>{product.attributes.registroSanitario}</dd>
                </div>
              )}
            </dl>
          )}

          {displayDesc && (
            <div className="mn-profile-description">
              <strong style={{ display: 'block', fontSize: 'var(--text-sm)', marginBottom: '0.35rem' }}>
                {t('products.description')}
              </strong>
              <p style={{ margin: 0, whiteSpace: 'pre-line', color: 'var(--color-text-secondary)' }}>
                {displayDesc}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
