import { useState } from 'react'
import { Plus, Star, Trash2, Upload } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { Button } from '../ui/System'
import { MoneyInput } from '../ui/MoneyInput'
import type { Currency, ProductVariant } from '../../../../shared/types'

export function ImageListEditor({
  idPrefix,
  images,
  onChange,
}: {
  idPrefix: string
  images: string[]
  onChange: (next: string[]) => void
}) {
  const { t } = useI18n()
  const [url, setUrl] = useState('')

  function addUrl() {
    const clean = url.trim()
    if (!clean) return
    onChange([...images, clean])
    setUrl('')
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange([...images, reader.result])
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  return (
    <div className="ds-form" style={{ gap: '0.625rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          id={`${idPrefix}-url`}
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addUrl()
            }
          }}
          placeholder="https://..."
          style={{
            flex: '1 1 240px',
            padding: '0.55rem 0.75rem',
            borderRadius: '10px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-surface)',
            color: 'var(--color-text)',
          }}
        />
        <button type="button" className="ds-btn secondary" onClick={addUrl}>
          <Plus size={15} />
          {t('products.addImage')}
        </button>
        <label className="ds-btn quiet" style={{ cursor: 'pointer' }}>
          <Upload size={15} />
          <span>{t('products.uploadPhoto')}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFile}
            style={{ display: 'none' }}
          />
        </label>
      </div>

      {images.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.625rem' }}>
          {images.map((src, i) => (
            <div
              key={`${src}-${i}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.35rem',
                borderRadius: '10px',
                border: i === 0 ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
                background: 'var(--color-bg)',
              }}
            >
              <img
                src={src}
                alt=""
                style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 6 }}
              />
              {i > 0 && (
                <button
                  type="button"
                  className="ds-icon"
                  title={t('products.setPrimary')}
                  onClick={() => {
                    const next = [src, ...images.filter((_, idx) => idx !== i)]
                    onChange(next)
                  }}
                >
                  <Star size={14} />
                </button>
              )}
              <button
                type="button"
                className="ds-icon"
                aria-label={t('common.delete')}
                onClick={() => onChange(images.filter((_, idx) => idx !== i))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function VariantListEditor({
  variants,
  productId = '',
  defaultPrice,
  currency = 'PYG',
  onChange,
}: {
  variants: ProductVariant[]
  productId?: string
  defaultPrice: number
  currency?: Currency
  onChange: (next: ProductVariant[]) => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const [price, setPrice] = useState(String(defaultPrice))
  const [stock, setStock] = useState('0')

  function addVariant() {
    if (!name.trim() || !value.trim()) return
    const next: ProductVariant = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      name: name.trim(),
      value: value.trim(),
      sku: '',
      barcode: null,
      price: Math.max(0, Math.round(Number(price) || defaultPrice)),
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      image: null,
    }
    onChange([...variants, next])
    setValue('')
  }

  return (
    <div className="ds-form" style={{ gap: '0.75rem' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.5rem',
          alignItems: 'end',
        }}
      >
        <div className="ds-field">
          <label>{t('products.variantName')}</label>
          <div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cor / Voltagem" />
          </div>
        </div>
        <div className="ds-field">
          <label>{t('products.variantValue')}</label>
          <div>
            <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="220V" />
          </div>
        </div>
        <div className="ds-field">
          <label>{t('products.price')}</label>
          <div>
            <MoneyInput
              currency={currency}
              valueMinor={Number(price) || 0}
              onChangeMinor={(m) => setPrice(String(m ?? 0))}
            />
          </div>
        </div>
        <div className="ds-field">
          <label>{t('products.stock')}</label>
          <div>
            <input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
        </div>
        <Button className="secondary" onClick={addVariant}>
          <Plus size={15} />
          {t('products.variantAdd')}
        </Button>
      </div>

      {variants.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.4rem' }}>
          {variants.map((v, idx) => (
            <li
              key={v.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                padding: '0.45rem 0.75rem',
                borderRadius: '10px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg)',
              }}
            >
              <span>
                <strong>{v.name}:</strong> {v.value} · {t('products.price')}: {v.price} ·{' '}
                {t('products.stock')}: {v.stock}
              </span>
              <button
                type="button"
                className="ds-icon"
                aria-label={t('common.delete')}
                onClick={() => onChange(variants.filter((_, i) => i !== idx))}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
