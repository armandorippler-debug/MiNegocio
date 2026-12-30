import { useEffect, useRef, useState } from 'react'
import { Building, Plus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable, Field } from '../components/ui/System'
import { LogoInput } from '../components/ui/LogoInput'
import type { Company, Plan } from '../../../shared/types'

function CompanyDetails({
  company,
  canEdit,
  canSuspend,
  canReactivate,
  inline = false,
  onUpdated,
  onClose,
}: {
  company: Company
  canEdit: boolean
  canSuspend: boolean
  canReactivate: boolean
  inline?: boolean
  onUpdated: (updated: Company) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const { hasPermission } = useAuth()
  const [name, setName] = useState(company.name)
  const [legalName, setLegalName] = useState(company.legalName)
  const [taxId, setTaxId] = useState(company.taxId)
  const [email, setEmail] = useState(company.email)
  const [phone, setPhone] = useState(company.phone)
  const [whatsapp, setWhatsapp] = useState(company.whatsapp)
  const [address, setAddress] = useState(company.address)
  const [panelLogo, setPanelLogo] = useState(company.settings.panelLogo ?? '')
  const [panelPrimaryColor, setPanelPrimaryColor] = useState(
    company.settings.panelPrimaryColor ?? '#244fe1',
  )
  const [panelHoverColor, setPanelHoverColor] = useState(
    company.settings.panelHoverColor ?? '#1539b7',
  )
  const [panelTextColor, setPanelTextColor] = useState(
    company.settings.panelTextColor ?? '#0f172a',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const isDirty =
    name !== company.name ||
    legalName !== company.legalName ||
    taxId !== company.taxId ||
    email !== company.email ||
    phone !== company.phone ||
    whatsapp !== company.whatsapp ||
    address !== company.address ||
    (panelLogo.trim() || '') !== (company.settings.panelLogo ?? '') ||
    panelPrimaryColor !== (company.settings.panelPrimaryColor ?? '#244fe1') ||
    panelHoverColor !== (company.settings.panelHoverColor ?? '#1539b7') ||
    panelTextColor !== (company.settings.panelTextColor ?? '#0f172a')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await api.companies.update(company.id, {
        name,
        legalName,
        taxId,
        email,
        phone,
        whatsapp,
        address,
        panelLogo: panelLogo.trim() ? panelLogo.trim() : null,
        panelPrimaryColor,
        panelHoverColor,
        panelTextColor,
      })
      onUpdated(updated)
      window.dispatchEvent(new CustomEvent('mn-company-updated', { detail: updated }))
      setSaved(true)
      if (!inline) onClose()
    } catch {
      setError(t('companies.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function toggleStatus(status: Company['status']) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.companies.setStatus(company.id, status)
      onUpdated(updated)
    } catch {
      setError(t('companies.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form mn-company-details">
      <div className="ds-page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {panelLogo ? (
            <img
              src={panelLogo}
              alt={company.name}
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                objectFit: 'contain',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
              }}
            />
          ) : (
            <Building size={24} />
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
            <h3 style={{ margin: 0 }}>{company.name}</h3>
            <small style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)' }}>
              {company.country} · {company.currency} · {company.timezone} · {company.taxId}
            </small>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:'.4rem',flexWrap:'wrap'}}>
          <Badge status={company.status} />
          {inline && hasPermission('subscription.view') && company.plan && <span className="ds-badge" style={{textTransform:'capitalize'}}>{company.plan}</span>}
        </div>
      </div>

      {canEdit ? (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-form-grid" style={{ alignItems: 'start' }}>
            <div>
              <Field
                id={`c-name-${company.id}`}
                label={t('settings.name')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <small
                style={{
                  display: 'block',
                  marginTop: '0.25rem',
                  color: 'var(--color-text-secondary)',
                  fontSize: 'var(--text-xs)',
                }}
              >
                {t('companies.storeNameHint')}
              </small>
            </div>
            <Field
              id={`c-legal-${company.id}`}
              label={t('settings.legalName')}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              required
            />
            <Field
              id={`c-tax-${company.id}`}
              label={t('settings.taxId')}
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              required
            />
            <Field
              id={`c-email-${company.id}`}
              label={t('settings.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Field
              id={`c-phone-${company.id}`}
              label={t('settings.phone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <Field
              id={`c-wa-${company.id}`}
              label={t('companies.whatsapp')}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              required
            />
            <div className="ds-form-span">
              <Field
                id={`c-addr-${company.id}`}
                label={t('companies.address')}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>
            <div className="ds-form-span">
              <LogoInput
                id={`c-panel-logo-${company.id}`}
                label={t('companies.panelLogo')}
                value={panelLogo}
                onChange={setPanelLogo}
              />
            </div>
          </div>

          <div
            className="mn-company-colors"
            style={{
              padding: '0.875rem',
              borderRadius: '12px',
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
                marginBottom: '0.35rem',
              }}
            >
              <strong style={{ fontSize: 'var(--text-sm)' }}>{t('companies.panelColorsTitle')}</strong>
              <button
                type="button"
                className="ds-btn quiet"
                style={{ padding: '0.25rem 0.6rem', fontSize: 'var(--text-xs)' }}
                onClick={() => {
                  setPanelPrimaryColor('#244fe1')
                  setPanelHoverColor('#1539b7')
                  setPanelTextColor('#0f172a')
                }}
              >
                {t('companies.resetColors')}
              </button>
            </div>
            <small
              style={{
                display: 'block',
                marginBottom: '0.75rem',
                color: 'var(--color-text-secondary)',
                fontSize: 'var(--text-xs)',
              }}
            >
              {t('companies.panelColorsDesc')}
            </small>
            <div
              className="mn-color-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="ds-field">
                <label htmlFor={`c-col-pri-${company.id}`}>{t('companies.panelPrimaryColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id={`c-col-pri-${company.id}`}
                    type="color"
                    value={panelPrimaryColor}
                    onChange={(e) => setPanelPrimaryColor(e.target.value)}
                  />
                  <span>{panelPrimaryColor}</span>
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor={`c-col-hov-${company.id}`}>{t('companies.panelHoverColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id={`c-col-hov-${company.id}`}
                    type="color"
                    value={panelHoverColor}
                    onChange={(e) => setPanelHoverColor(e.target.value)}
                  />
                  <span>{panelHoverColor}</span>
                </div>
              </div>
              <div className="ds-field">
                <label htmlFor={`c-col-txt-${company.id}`}>{t('companies.panelTextColor')}</label>
                <div className="sf-color-pill">
                  <input
                    id={`c-col-txt-${company.id}`}
                    type="color"
                    value={panelTextColor}
                    onChange={(e) => setPanelTextColor(e.target.value)}
                  />
                  <span>{panelTextColor}</span>
                </div>
              </div>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          {saved && <p className="ds-note">{t('companies.saveSuccess')}</p>}
          <div className="ds-form-actions">
            {company.status === 'active' && canSuspend && (
              <Button
                className="danger"
                disabled={busy}
                onClick={() => void toggleStatus('suspended')}
              >
                {t('companies.suspend')}
              </Button>
            )}
            {company.status !== 'active' && canReactivate && (
              <Button
                className="secondary"
                disabled={busy}
                onClick={() => void toggleStatus('active')}
              >
                {t('companies.reactivate')}
              </Button>
            )}
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p>{company.legalName}</p>
          <p>{company.email}</p>
          <p>{company.phone}</p>
          <p>{company.address}</p>
        </>
      )}
      {inline && (
        <div className="ds-form mn-company-extra" style={{ marginTop: '0.75rem' }}>
          <section className="card settings-section">
            <h3>{t('settings.regionalSettings')}</h3>
            <dl className="ds-kv">
              <div>
                <dt>{t('settings.country')}</dt>
                <dd>{company.country}</dd>
              </div>
              <div>
                <dt>{t('settings.language')}</dt>
                <dd>{company.language}</dd>
              </div>
              <div>
                <dt>{t('settings.currency')}</dt>
                <dd>{company.currency}</dd>
              </div>
              <div>
                <dt>{t('settings.timezone')}</dt>
                <dd>{company.timezone}</dd>
              </div>
            </dl>
          </section>

          {hasPermission('subscription.view') && (
            <section className="card settings-section">
              <h3>{t('settings.subscription')}</h3>
              <dl className="ds-kv">
                <div>
                  <dt>{t('settings.plan')}</dt>
                  <dd>{company.plan}</dd>
                </div>
                <div>
                  <dt>{t('settings.subscriptionStatus')}</dt>
                  <dd>
                    <Badge status={company.subscriptionStatus} />
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default function CompaniesPage() {
  const { user, hasPermission } = useAuth()
  const { t } = useI18n()
  const [rows, setRows] = useState<Company[]>()
  const [plans, setPlans] = useState<Plan[]>([])
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const canCreate = user?.role === 'super_admin' && hasPermission('companies.create')
  const canEdit = hasPermission('companies.edit')
  const canSuspend = user?.role === 'super_admin' && hasPermission('companies.suspend')
  const canReactivate = user?.role === 'super_admin' && hasPermission('companies.reactivate')

  useEffect(() => {
    api.companies
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
    if (user?.role === 'super_admin') {
      api.plans
        .list()
        .then((list) => setPlans(list.filter((p) => p.active)))
        .catch(() => setPlans([]))
    }
  }, [user?.role])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  function handleUpdated(updated: Company) {
    setRows((prev) => prev?.map((c) => (c.id === updated.id ? updated : c)))
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    try {
      const logo = String(form.get('logo') ?? '').trim()
      const logoWide = String(form.get('logoWide') ?? '').trim()
      const showStoreName = form.get('showStoreName') === 'on'
      const created = await api.companies.create({
        name: String(form.get('name')),
        legalName: String(form.get('legalName')),
        country: String(form.get('country')),
        taxId: String(form.get('taxId')),
        slug: String(form.get('slug')),
        plan: String(form.get('plan')),
        email: String(form.get('email')),
        phone: String(form.get('phone')),
        whatsapp: String(form.get('whatsapp')),
        address: String(form.get('address')),
        logo: logo || null,
        logoWide: logoWide || null,
        showStoreName,
      })
      setRows((prev) => (prev ? [created, ...prev] : [created]))
      e.currentTarget.reset()
      setCreating(false)
    } catch {
      setCreateError(t('companies.saveError'))
    } finally {
      setBusy(false)
    }
  }

  const isSuperAdmin = user?.role === 'super_admin'

  return (
    <section className="companies-page mn-companies">
      <style>{`
@media(max-width:640px){
.mn-companies .mn-company-extra{display:none!important}
.mn-companies,.mn-companies .mn-company-profile,.mn-companies .mn-company-details,.mn-companies .ds-form,.mn-companies .ds-form-grid,.mn-companies .ds-form-span,.mn-companies .ds-field{min-width:0;max-width:100%;box-sizing:border-box}
.mn-companies .mn-company-profile{width:100%;padding:.75rem}
.mn-companies .ds-form-grid{grid-template-columns:minmax(0,1fr)!important;gap:.65rem}
.mn-companies .ds-form-grid>*{min-width:0}
.mn-companies .ds-form-span{grid-column:1/-1}
.mn-companies .ds-field>div{min-width:0;max-width:100%}
.mn-companies .ds-field input:not([type=color]):not([type=hidden]){min-width:0;width:100%;max-width:100%;box-sizing:border-box}
.mn-companies .ds-page-head{flex-wrap:wrap;gap:.5rem}
.mn-companies .mn-company-details .ds-page-head>div{min-width:0;max-width:100%;overflow-wrap:anywhere}
.mn-companies .ds-logo-row{display:flex;flex-wrap:wrap;gap:.5rem;min-width:0;max-width:100%}
.mn-companies .ds-logo-file-chip{flex:1 1 0;min-width:0;gap:.5rem}
.mn-companies .ds-logo-file-chip span{min-width:0;overflow-wrap:anywhere;font-size:.8rem}
.mn-companies .ds-logo-thumb{flex-shrink:0}
.mn-companies .ds-logo-upload{flex:1 0 100%;justify-content:center;white-space:normal}
.mn-companies .mn-company-colors{padding:.65rem!important;min-width:0}
.mn-companies .mn-color-grid{grid-template-columns:minmax(0,1fr)!important;gap:.5rem!important}
.mn-companies .sf-color-pill{min-width:0;max-width:100%;padding:.35rem .6rem;box-sizing:border-box}
.mn-companies .ds-form-actions>button[type=submit]{width:100%;justify-content:center}
.mn-companies .ds-kv dd{overflow-wrap:anywhere;min-width:0}
}
`}</style>
      <div className="ds-page-head">
        <h1>{isSuperAdmin ? t('companies.title') : t('companies.profileTitle')}</h1>
        {canCreate && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('companies.create')}
          </Button>
        )}
      </div>

      {failed ? (
        <p role="alert">{t('companies.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : !isSuperAdmin && rows[0] ? (
        <div className="card mn-company-profile" style={{ maxWidth: '820px' }}>
          <CompanyDetails
            key={rows[0].id}
            company={rows[0]}
            canEdit={canEdit}
            canSuspend={false}
            canReactivate={false}
            inline
            onUpdated={handleUpdated}
            onClose={() => {}}
          />
        </div>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            [
              'companies.name',
              (c) => (
                <strong className="ds-name">
                  <Building size={17} />
                  {c.name}
                </strong>
              ),
            ],
            ['companies.country', (c) => c.country],
            ['companies.currency', (c) => c.currency],
            ['companies.status', (c) => <Badge status={c.status} />],
            ['companies.plan', (c) => c.plan ?? '—'],
          ]}
          details={(c, close) => (
            <CompanyDetails
              key={c.id}
              company={c}
              canEdit={canEdit}
              canSuspend={canSuspend}
              canReactivate={canReactivate}
              onUpdated={handleUpdated}
              onClose={close}
            />
          )}
        />
      )}

      {canCreate && (
        <dialog
          ref={dialogRef}
          className="ds-dialog"
          aria-label={t('companies.create')}
          onClose={() => setCreating(false)}
        >
          <h2>{t('companies.create')}</h2>
          <form className="ds-form" onSubmit={handleCreate}>
            <Field id="new-c-name" name="name" label={t('settings.name')} required />
            <Field id="new-c-legal" name="legalName" label={t('settings.legalName')} required />
            <div className="ds-field">
              <label htmlFor="new-c-country">{t('regional.country')}</label>
              <div>
                <select id="new-c-country" name="country" defaultValue="PY">
                  <option value="PY">{t('regional.paraguay')}</option>
                  <option value="BR">{t('regional.brazil')}</option>
                </select>
              </div>
            </div>
            <Field id="new-c-tax" name="taxId" label={t('settings.taxId')} required />
            <Field id="new-c-slug" name="slug" label={t('companies.slug')} required />
            <div className="ds-field">
              <label htmlFor="new-c-plan">{t('companies.plan')}</label>
              <div>
                <select id="new-c-plan" name="plan" defaultValue={plans[0]?.id ?? 'plan-starter'}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Field id="new-c-email" name="email" type="email" label={t('settings.email')} required />
            <Field id="new-c-phone" name="phone" label={t('settings.phone')} required />
            <Field id="new-c-wa" name="whatsapp" label={t('companies.whatsapp')} required />
            <Field id="new-c-addr" name="address" label={t('companies.address')} required />
            <LogoInput id="new-c-logo" name="logo" label={t('settings.logoUrl')} />
            <LogoInput id="new-c-logo-wide" name="logoWide" label={t('settings.logoWideUrl')} wide />
            <label className="permission-item">
              <input type="checkbox" name="showStoreName" defaultChecked />
              <span>{t('settings.showStoreName')}</span>
            </label>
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
