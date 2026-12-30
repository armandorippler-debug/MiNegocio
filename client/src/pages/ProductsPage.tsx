import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, Search, ChevronRight } from 'lucide-react'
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
  const [mobileQuery,setMobileQuery]=useState('')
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
      const result = await api.products.delete(id)
      if (!result.deleted) throw new Error('Delete failed')
      setRows((prev) => prev?.filter((item) => item.id !== id))
      setSelectedIds((prev) => prev.filter((x) => x !== id))
      setView({ mode: 'list' })
    } catch (error) {
      window.alert((language === 'es' ? 'No se pudo eliminar el producto. Puede estar vinculado a un pedido. ' : 'Não foi possível excluir o produto. Ele pode estar vinculado a um pedido. ') + String(error))
    } finally {
      setBusy(false)
    }
  }

  async function handleBulkDelete() {
    if (busy || !selectedIds.length) return
    setBusy(true)
    try {
      const deletedSet = new Set<string>()
      try {
        for (let i = 0; i < selectedIds.length; i += 200) {
          const result = await api.products.bulkDelete(selectedIds.slice(i, i + 200))
          result.deletedIds.forEach((id) => deletedSet.add(id))
        }
      } finally {
        setRows((prev) => prev?.filter((item) => !deletedSet.has(item.id)))
        setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)))
      }
      setConfirmBulk(false)
      if (deletedSet.size !== selectedIds.length) {
        window.alert(language === 'es' ? 'Algunos productos no se pudieron eliminar. Verifique si están vinculados a pedidos.' : 'Alguns produtos não puderam ser excluídos. Verifique se estão vinculados a pedidos.')
      }
    } catch (error) {
      window.alert(String(error))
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
    <section className="products-page mn-products-list">
      <style>{`
        .mn-products-list .mn-mobile-products,.mn-products-list .mn-new-short {display:none}
        @media(max-width:640px){
          .mn-products-list .mn-desktop-products,.mn-products-list .mn-new-full {display:none}
          .mn-products-list .mn-new-short {display:inline}
          .mn-products-list .mn-new-product {width:auto;min-height:40px;padding:.45rem .7rem;font-size:.85rem}
          .mn-products-list .mn-mobile-products {display:grid;gap:.6rem;min-width:0}
          .mn-products-list .mn-mobile-products .ds-search {max-width:none;box-sizing:border-box}
          .mn-products-list .ds-page-head {margin-bottom:.65rem;}
          .mn-products-list .mn-product-card {position:relative;display:flex;align-items:center;gap:.45rem;padding:.65rem;border:1px solid var(--color-border);border-radius:12px;background:var(--color-surface);min-width:0}
          .mn-products-list .mn-product-card > input[type=checkbox] {position:absolute;top:.45rem;left:.45rem;z-index:2;width:20px;height:20px;margin:0;cursor:pointer;accent-color:var(--color-primary);}
          .mn-products-list .mn-product-open {display:grid;grid-template-columns:64px minmax(0,1fr) 16px;align-items:center;gap:.6rem;flex:1;min-width:0;text-align:left;background:none;border:0;color:var(--color-text);padding:0;font:inherit;cursor:pointer}
          .mn-products-list .mn-product-photo {width:64px;height:64px;display:grid;place-items:center;background:var(--color-surface-subtle);border-radius:8px;overflow:hidden}
          .mn-products-list .mn-product-photo img {width:64px!important;height:64px!important;object-fit:contain!important}
          .mn-products-list .mn-product-info {display:grid;gap:.25rem;min-width:0;overflow-wrap:anywhere}
          .mn-products-list .mn-product-info strong {font-size:.85rem;line-height:1.3}
          .mn-products-list .mn-product-info small {font-size:.72rem;color:var(--color-text-secondary)}
          .mn-products-list .mn-product-meta {display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
          .mn-products-list .ds-bulk-bar {flex-wrap:wrap}
        }
      `}</style>
      <div className="ds-page-head">
        <h1>{t('products.title')}</h1>
        {canCreate && (
          <Button className="mn-new-product" onClick={() => setView({ mode: 'create' })}>
            <Plus size={17} />
            <span className="mn-new-full">{t('products.create')}</span><span className="mn-new-short">{language==='es'?'Nuevo':'Novo'}</span>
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
        <>
        <div className="mn-desktop-products"><DataTable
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                  <Thumb src={p.images[0]} alt={p.name} />
                  <div style={{ display: 'grid', gap: '0.1rem', minWidth: 0 }}>
                    <strong style={{ overflowWrap: 'anywhere' }}>{p.name}</strong>
                    {p.brand && (
                      <small style={{ color: 'var(--color-text-secondary)', fontSize: '0.72rem' }}>
                        {p.brand}
                      </small>
                    )}
                  </div>
                </div>
              ),
            ],
            [
              'products.category',
              (p) =>
                p.subcategoryId
                  ? `${categoryName(p.categoryId)} › ${categoryName(p.subcategoryId)}`
                  : categoryName(p.categoryId),
            ],
            [
              'products.price',
              (p) => (
                <div style={{ display: 'grid', gap: '0.1rem' }}>
                  <strong style={{ whiteSpace: 'nowrap' }}>
                    {formatAmount(p.promoPrice ?? p.salePrice, currency, locale)}
                  </strong>
                  <small style={{ color: 'var(--color-text-secondary)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                    {t('products.stock')}: {p.stock}
                  </small>
                </div>
              ),
            ],
            [
              'products.status',
              (p) => <Badge status={p.status === 'published' ? 'active' : 'pending'} />,
            ],
          ]}
          onView={(p) => setView({ mode: 'profile', product: p })}
        /></div>
        <div className="mn-mobile-products">
          <label className="ds-search"><Search size={18}/><input type="search" value={mobileQuery} onChange={e=>setMobileQuery(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')}/></label>
          {rows.filter(p=>Object.values(p).some(v=>typeof v==='string'&&v.toLowerCase().includes(mobileQuery.trim().toLowerCase()))).map(p=>(
            <article className="mn-product-card" key={p.id}>
              {canDelete && <input type="checkbox" aria-label={p.name} checked={selectedIds.includes(p.id)} onChange={()=>toggleSelect(p.id)}/>}
              <button type="button" className="mn-product-open" onClick={()=>setView({mode:'profile',product:p})}>
                <span className="mn-product-photo"><Thumb src={p.images[0]} alt={p.name}/></span>
                <span className="mn-product-info"><strong>{p.name}</strong><small>{p.brand || '—'} · {categoryName(p.categoryId)}</small><strong>{formatAmount(p.promoPrice ?? p.salePrice,currency,locale)}</strong><span className="mn-product-meta"><small>{t('products.stock')}: {p.stock}</small><Badge status={p.status==='published'?'active':'pending'}/></span></span>
                <ChevronRight size={16}/>
              </button>
            </article>
          ))}
        </div></>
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
