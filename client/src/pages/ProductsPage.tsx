import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable, Thumb } from '../components/ui/System'
import { ProductFormView } from '../components/products/ProductFormView'
import { ProductProfileView } from '../components/products/ProductProfileView'
import { formatAmount } from '../../../shared/monetary'
import type { Category, Currency, ExchangeRateConfig, Product } from '../../../shared/types'

type ViewState =
  | { mode: 'list' }
  | { mode: 'create' }
  | { mode: 'profile'; product: Product }
  | { mode: 'edit'; product: Product }

export default function ProductsPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Product[]>()
  const [categories, setCategories] = useState<Category[]>([])
  const [currency, setCurrency] = useState<Currency>('PYG')
  const [exchangeRates, setExchangeRates] = useState<ExchangeRateConfig | null>(null)
  const [failed, setFailed] = useState(false)
  const [view, setView] = useState<ViewState>({ mode: 'list' })
  const [busy, setBusy] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [confirmBulk, setConfirmBulk] = useState(false)
  const confirmDialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = hasPermission('products.create')
  const canEdit = hasPermission('products.edit')
  const canEditPrice = hasPermission('salePrice.edit')
  const canDelete = hasPermission('products.delete')
  const locale = language === 'es' ? 'es-PY' : 'pt-BR'

  useEffect(() => {
    Promise.all([
      api.products.list(),
      hasPermission('categories.view')
        ? api.categories.list().catch(() => [] as Category[])
        : Promise.resolve([]),
      user?.companyId && hasPermission('settings.view')
        ? api.companies.get(user.companyId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([prodList, catList, company]) => {
        setRows(prodList)
        setCategories(catList)
        if (company) {
          setCurrency(company.currency)
          setExchangeRates(company.settings.exchangeRates ?? null)
        }
      })
      .catch(() => setFailed(true))
  }, [user?.companyId, hasPermission])

  useEffect(() => {
    if (confirmBulk) confirmDialogRef.current?.showModal()
    else confirmDialogRef.current?.close()
  }, [confirmBulk])

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleDeleteSingle(id: string) {
    if (busy) return
    setBusy(true)
    try {
      await api.products.delete(id)
      setRows((prev) => prev?.filter((item) => item.id !== id))
      setSelectedIds((prev) => prev.filter((x) => x !== id))
      setView({ mode: 'list' })
    } finally {
      setBusy(false)
    }
  }

  async function handleBulkDelete() {
    if (busy || !selectedIds.length) return
    setBusy(true)
    try {
      const results = await Promise.allSettled(selectedIds.map((id) => api.products.delete(id)))
      const deletedSet = new Set(
        selectedIds.filter((_, idx) => results[idx].status === 'fulfilled'),
      )
      setRows((prev) => prev?.filter((item) => !deletedSet.has(item.id)))
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)))
      setConfirmBulk(false)
    } finally {
      setBusy(false)
    }
  }

  const categoryName = (id?: string | null) =>
    id ? (categories.find((c) => c.id === id)?.name ?? '—') : '—'

  if (view.mode === 'profile') {
    return (
      <section className="products-page">
        <ProductProfileView
          product={view.product}
          categories={categories}
          currency={currency}
          exchangeRates={exchangeRates}
          locale={locale}
          canEdit={canEdit}
          canDelete={canDelete}
          onBack={() => setView({ mode: 'list' })}
          onEdit={() => setView({ mode: 'edit', product: view.product })}
          onDelete={() => void handleDeleteSingle(view.product.id)}
        />
      </section>
    )
  }

  if (view.mode === 'create' || view.mode === 'edit') {
    return (
      <section className="products-page">
        <ProductFormView
          mode={view.mode}
          product={view.mode === 'edit' ? view.product : undefined}
          categories={categories}
          currency={currency}
          exchangeRates={exchangeRates}
          locale={locale}
          canEditPrice={canEditPrice}
          onCancel={() =>
            view.mode === 'edit'
              ? setView({ mode: 'profile', product: view.product })
              : setView({ mode: 'list' })
          }
          onSaved={(saved) => {
            setRows((prev) => {
              if (!prev) return [saved]
              return view.mode === 'create'
                ? [saved, ...prev]
                : prev.map((item) => (item.id === saved.id ? saved : item))
            })
            setView({ mode: 'profile', product: saved })
          }}
        />
      </section>
    )
  }

  return (
    <section className="products-page">
      <div className="ds-page-head">
        <h1>{t('products.title')}</h1>
        {canCreate && (
          <Button onClick={() => setView({ mode: 'create' })}>
            <Plus size={17} />
            {t('products.create')}
          </Button>
        )}
      </div>

      {canDelete && selectedIds.length > 0 && (
        <div className="ds-bulk-bar">
          <span>
            {t('products.selectedCount').replace('{{count}}', String(selectedIds.length))}
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button className="quiet" onClick={() => setSelectedIds([])}>
              {t('common.cancel')}
            </Button>
            <Button className="danger" onClick={() => setConfirmBulk(true)}>
              <Trash2 size={16} />
              {t('products.deleteSelected')}
            </Button>
          </div>
        </div>
      )}

      {failed ? (
        <p role="alert">{t('products.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            ...(canDelete
              ? [
                  [
                    'common.actions',
                    (p: Product) => (
                      <input
                        type="checkbox"
                        aria-label={p.name}
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                      />
                    ),
                  ] as [string, (p: Product) => React.ReactNode],
                ]
              : []),
            [
              'products.name',
              (p) => (
                <strong className="ds-name">
                  <Thumb src={p.images[0]} alt={p.name} />
                  {p.name}
                </strong>
              ),
            ],
            ['products.brand', (p) => p.brand || '—'],
            [
              'products.category',
              (p) =>
                p.subcategoryId
                  ? `${categoryName(p.categoryId)} › ${categoryName(p.subcategoryId)}`
                  : categoryName(p.categoryId),
            ],
            ['products.price', (p) => formatAmount(p.promoPrice ?? p.salePrice, currency, locale)],
            ['products.stock', (p) => p.stock],
            [
              'products.status',
              (p) => <Badge status={p.status === 'published' ? 'active' : 'pending'} />,
            ],
          ]}
          onView={(p) => setView({ mode: 'profile', product: p })}
        />
      )}

      {canDelete && (
        <dialog
          ref={confirmDialogRef}
          className="ds-dialog"
          aria-label={t('products.deleteSelected')}
          onClose={() => setConfirmBulk(false)}
        >
          <h2>{t('products.deleteSelected')}</h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
            {t('products.confirmBulkDelete').replace('{{count}}', String(selectedIds.length))}
          </p>
          <div className="ds-form-actions" style={{ marginTop: '1.25rem' }}>
            <Button className="quiet" onClick={() => setConfirmBulk(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="danger" disabled={busy} onClick={() => void handleBulkDelete()}>
              <Trash2 size={16} />
              {t(busy ? 'common.loading' : 'common.confirm')}
            </Button>
          </div>
        </dialog>
      )}
    </section>
  )
}
