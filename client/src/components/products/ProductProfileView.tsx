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
    <div className="ds-form" style={{ gap: '1rem' }}>
      <div className="ds-page-head">
        <Button className="quiet" onClick={onBack}>
          <ArrowLeft size={16} />
          {t('products.backToList')}
        </Button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Badge status={product.status === 'published' ? 'active' : 'pending'} />
          {canEdit && (
            <Button className="secondary" onClick={onEdit}>
              <Pencil size={15} />
              {t('products.editProduct')}
            </Button>
          )}
          {canDelete && (
            <Button className="danger" onClick={onDelete}>
              <Trash2 size={15} />
              {t('common.delete')}
            </Button>
          )}
        </div>
      </div>

      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div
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
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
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
              <strong style={{ fontSize: '1.5rem' }}>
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
            <div>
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
