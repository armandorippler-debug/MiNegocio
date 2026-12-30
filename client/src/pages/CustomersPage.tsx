import { useNavigate, useSearchParams } from 'react-router-dom'
import { OrderPaymentBadge, resolveOrderPaymentStatus } from '../components/orders/OrderTracker'
import { formatAmount } from '../../../shared/monetary'
import { useEffect, useRef, useState } from 'react'
import { Plus, UserRound, X, Search, ChevronRight, ArrowLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, DataTable, Field } from '../components/ui/System'
import type { Customer, Order } from '../../../shared/types'

function CustomerDetails({
  customer,
  canEdit,
  canDelete,
  onUpdated,
  onDeleted,
}: {
  customer: Customer
  canEdit: boolean
  canDelete: boolean
  onUpdated: (c: Customer) => void
  onDeleted: (id: string) => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(customer.name)
  const [email, setEmail] = useState(customer.email)
  const [phone, setPhone] = useState(customer.phone)
  const [document, setDocument] = useState(customer.document ?? '')
  const savedStreet =
    customer.address?.street || customer.address?.address || customer.address?.line1 || ''
  const savedCity = customer.address?.city || ''
  const [street, setStreet] = useState(savedStreet)
  const [city, setCity] = useState(savedCity)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const isDirty =
    name !== customer.name ||
    email !== customer.email ||
    phone !== customer.phone ||
    (document.trim() || '') !== (customer.document ?? '') ||
    street.trim() !== savedStreet ||
    city.trim() !== savedCity

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const nextAddress =
        street.trim() || city.trim()
          ? {
              ...(customer.address ?? {}),
              street: street.trim(),
              city: city.trim(),
            }
          : null
      const updated = await api.customers.update(customer.id, {
        name,
        email,
        phone,
        document: document.trim() ? document.trim() : null,
        address: nextAddress,
      })
      onUpdated(updated)
      setSaved(true)
    } catch {
      setError(t('customers.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.customers.delete(customer.id)
      onDeleted(customer.id)
    } catch {
      setError(t('customers.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <h3>{customer.name}</h3>
      {canEdit ? (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-form-grid">
            <Field
              id={`cu-name-${customer.id}`}
              label={t('customers.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Field
              id={`cu-phone-${customer.id}`}
              label={t('storefront.customerPhone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Field
              id={`cu-email-${customer.id}`}
              label={t('customers.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Field
              id={`cu-doc-${customer.id}`}
              label={t('customers.document')}
              value={document}
              onChange={(e) => setDocument(e.target.value)}
            />
            <Field
              id={`cu-street-${customer.id}`}
              label={t('storefront.address')}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
            />
            <Field
              id={`cu-city-${customer.id}`}
              label={t('storefront.city')}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          {saved && <p className="ds-note">{t('common.success')}</p>}
          <div className="ds-form-actions">
            {canDelete && (
              <Button className="danger" disabled={busy} onClick={() => void remove()}>
                {t('common.delete')}
              </Button>
            )}
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p>{customer.email || '—'}</p>
          <p>{customer.phone || '—'}</p>
          <p>{customer.document || '—'}</p>
        </>
      )}
    </div>
  )
}

export default function CustomersPage() {
  const { hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Customer[]>()
  const [failed, setFailed] = useState(false)
  const [mobileQuery, setMobileQuery] = useState('')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const mobileSelected = params.get('customer')
  const setMobileSelected = (id: string | null) => setParams(id ? { customer: id } : {})
  const [editing, setEditing] = useState(false)
  const [history, setHistory] = useState<Order[]>()
  const [historyFailed, setHistoryFailed] = useState(false)
  const canViewOrders = hasPermission('orders.view')
  useEffect(() => {
    setHistory(undefined)
    setHistoryFailed(false)
    if (!mobileSelected || !canViewOrders) return
    let active = true
    api.orders.list().then(list => {
      if (active) setHistory(list.filter(o => o.customerId === mobileSelected).sort((a,b) => b.createdAt.localeCompare(a.createdAt)))
    }).catch(() => { if (active) setHistoryFailed(true) })
    return () => { active = false }
  }, [mobileSelected, canViewOrders])
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)
  const mobileDialogRef = useRef<HTMLDialogElement>(null)
  const selectedCustomer = rows?.find(c => c.id === mobileSelected)
  useEffect(() => {
    const dialog = mobileDialogRef.current
    if (editing && dialog && !dialog.open) dialog.showModal()
    else if (!editing && dialog?.open) dialog.close()
  }, [editing])
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = hasPermission('customers.create')
  const canEdit = hasPermission('customers.edit')
  const canDelete = hasPermission('customers.delete')

  useEffect(() => {
    api.customers
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    const doc = String(form.get('document') ?? '').trim()
    const newStreet = String(form.get('street') ?? '').trim()
    const newCity = String(form.get('city') ?? '').trim()
    try {
      const created = await api.customers.create({
        name: String(form.get('name')),
        email: String(form.get('email') ?? ''),
        phone: String(form.get('phone') ?? ''),
        document: doc ? doc : null,
        address:
          newStreet || newCity
            ? {
                street: newStreet,
                city: newCity,
              }
            : null,
      })
      setRows((prev) => (prev ? [created, ...prev] : [created]))
      e.currentTarget.reset()
      setCreating(false)
    } catch {
      setCreateError(t('customers.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard-page mn-customers">
      <style>{`
.mn-mobile-customers { display:none; }
.mn-customer-dialog { max-height:90dvh; overflow-y:auto; }
.mn-customer-dialog::backdrop { background:rgba(0,0,0,.45); }
@media(max-width:640px){
.mn-desktop-customers { display:none; }
.mn-mobile-customers { display:grid; gap:.5rem; min-width:0; }
.mn-customers .mn-customer-row { display:flex; align-items:center; gap:.65rem; width:100%; text-align:start; padding:.75rem; color:var(--color-text); }
.mn-customer-row > svg { flex-shrink:0; }
.mn-customer-row > span { display:grid; gap:.25rem; flex:1; min-width:0; overflow-wrap:anywhere; }
.mn-customer-row small { color:var(--color-text-secondary); font-size:.75rem; }
.mn-customers .ds-page-head button { padding:.5rem .65rem; font-size:.8rem; box-shadow:none; }
}
`}</style>
      {selectedCustomer ? (
        <div className="ds-form">
          <div className="ds-page-head">
            <Button className="secondary" onClick={() => setMobileSelected(null)}><ArrowLeft size={18}/>{t('customers.title')}</Button>
            {canEdit && <Button onClick={() => setEditing(true)}>{language === 'es' ? 'Editar' : 'Editar'}</Button>}
          </div>
          <div className="card ds-form" style={{padding:'1rem'}}>
            <h2>{selectedCustomer.name}</h2>
            {[[t('storefront.customerPhone'),selectedCustomer.phone],[t('customers.email'),selectedCustomer.email],[t('customers.document'),selectedCustomer.document],[t('storefront.address'),selectedCustomer.address?.street || selectedCustomer.address?.address || selectedCustomer.address?.line1],[t('storefront.city'),selectedCustomer.address?.city]].map(([label,value]) => <div key={label}><small>{label}</small><p>{value || '—'}</p></div>)}
          </div>
          {canViewOrders && <div className="ds-form">
            <h2>{language === 'es' ? 'Historial de pedidos' : 'Histórico de pedidos'}</h2>
            {historyFailed ? <p role="alert">{t('orders.loadError')}</p> : !history ? <p>{t('common.loading')}</p> : history.length === 0 ? <p>{language === 'es' ? 'Sin pedidos' : 'Sem pedidos'}</p> : history.map(o => <button key={o.id} type="button" className="card mn-customer-row" style={{display:'flex',alignItems:'center',gap:'.75rem',padding:'.75rem',textAlign:'start',width:'100%'}} onClick={() => navigate('/orders?order=' + encodeURIComponent(o.id) + '&customer=' + encodeURIComponent(selectedCustomer.id))}>
              <span style={{display:'grid',gap:'.3rem',flex:1}}><strong>#{o.id.slice(0,8).toUpperCase()}</strong><small>{new Date(o.createdAt).toLocaleDateString(language === 'es' ? 'es-PY' : 'pt-BR')}</small><strong>{formatAmount(o.total,o.currency,language === 'es' ? 'es-PY' : 'pt-BR')}</strong><OrderPaymentBadge paymentStatus={resolveOrderPaymentStatus(o)} isOverdue={Boolean(o.dueDate && resolveOrderPaymentStatus(o) !== 'paid' && o.status !== 'cancelled' && new Date(o.dueDate).getTime() < Date.now())}/></span><ChevronRight size={18}/>
            </button>)}
          </div>}
        </div>
      ) : <>
      <div className="ds-page-head">
        <h1>{t('customers.title')}</h1>
        {canCreate && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('customers.create')}
          </Button>
        )}
      </div>

      {bulkFeedback && <p className="ds-note" role="status">{bulkFeedback}</p>}

      {failed ? (
        <p role="alert">{t('customers.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <>
        <div className="mn-desktop-customers"><DataTable
          rows={rows}
          onDeleteSelected={
            canDelete
              ? async (ids) => {
                  setBulkFeedback(null)
                  const res = await api.customers.bulkDelete(ids)
                  const deleted = new Set(res.deletedIds)
                  setRows((prev) => prev?.filter((c) => !deleted.has(c.id)))
                  if (res.blockedIds.length > 0) {
                    setBulkFeedback(
                      t('customers.bulkBlocked')
                        .replace('{{deleted}}', String(res.deletedIds.length))
                        .replace('{{blocked}}', String(res.blockedIds.length)),
                    )
                  }
                }
              : undefined
          }
          columns={[
            [
              'customers.name',
              (c) => (
                <strong className="ds-name">
                  <UserRound size={17} />
                  {c.name}
                </strong>
              ),
            ],
            ['customers.phone', (c) => c.phone || '—'],
            ['customers.email', (c) => c.email || '—'],
            ['customers.document', (c) => c.document ?? '—'],
          ]}
          details={(c) => (
            <CustomerDetails
              key={c.id}
              customer={c}
              canEdit={canEdit}
              canDelete={canDelete}
              onUpdated={(updated) =>
                setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
              }
              onDeleted={(id) => setRows((prev) => prev?.filter((item) => item.id !== id))}
            />
          )}
        /></div>
        <div className="mn-mobile-customers">
          <label className="ds-search"><Search size={18}/><input type="search" aria-label={t('common.search')} placeholder={t('common.search')} value={mobileQuery} onChange={e => setMobileQuery(e.target.value)}/></label>
          {rows.filter(c => [c.name,c.phone,c.email,c.document].some(v => String(v ?? '').toLowerCase().includes(mobileQuery.trim().toLowerCase()))).map(c => (
            <div key={c.id}>
              <button type="button" className="card mn-customer-row" onClick={() => setMobileSelected(c.id)}>
                <UserRound size={18}/><span><strong>{c.name}</strong><small>{c.phone || '—'}{c.document ? ' · ' + c.document : ''}</small></span><ChevronRight size={18}/>
              </button>
            </div>
          ))}
        </div>
        </>
      )}

      </>}
      <dialog ref={mobileDialogRef} className="ds-dialog mn-customer-dialog" aria-label={t('customers.title')} onClose={() => setEditing(false)}>
        <div className="ds-dialog-head">
          <h2>{t('customers.title')}</h2>
          <button type="button" className="ds-icon" aria-label={t('common.close')} onClick={() => setEditing(false)}><X size={18}/></button>
        </div>
        {selectedCustomer && <CustomerDetails key={selectedCustomer.id} customer={selectedCustomer} canEdit={canEdit} canDelete={canDelete} onUpdated={updated => setRows(prev => prev?.map(item => item.id === updated.id ? updated : item))} onDeleted={id => {setRows(prev => prev?.filter(item => item.id !== id));setEditing(false);setMobileSelected(null)}}/>}
      </dialog>
      {canCreate && (
        <dialog
          ref={dialogRef}
          className="ds-dialog"
          aria-label={t('customers.create')}
          onClose={() => setCreating(false)}
        >
          <div className="ds-dialog-head">
            <h2>{t('customers.create')}</h2>
            <button
              type="button"
              className="ds-icon"
              aria-label={t('common.close')}
              onClick={() => setCreating(false)}
            >
              <X size={18} />
            </button>
          </div>
          <form className="ds-form" onSubmit={handleCreate}>
            <div className="ds-form-grid">
              <Field id="new-cu-name" name="name" label={t('customers.name')} required />
              <Field
                id="new-cu-phone"
                name="phone"
                label={t('storefront.customerPhone')}
              />
              <Field id="new-cu-email" name="email" type="email" label={t('customers.email')} />
              <Field id="new-cu-doc" name="document" label={t('customers.document')} />
              <Field id="new-cu-street" name="street" label={t('storefront.address')} />
              <Field id="new-cu-city" name="city" label={t('storefront.city')} />
            </div>
            {createError && <p role="alert">{createError}</p>}
            <div className="ds-form-actions">
              <Button className="quiet" onClick={() => setCreating(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(busy ? 'common.loading' : 'common.create')}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  )
}
