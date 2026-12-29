import { useEffect, useState } from 'react'
import { Globe } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable, Field } from '../components/ui/System'
import type { Company } from '../../../shared/types'

function DomainEditor({
  company,
  onSaved,
}: {
  company: Company
  onSaved: (updated: Company) => void
}) {
  const { t } = useI18n()
  const [subdomain, setSubdomain] = useState(company.subdomain)
  const [domain, setDomain] = useState(company.domain ?? '')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (busy) return
    setBusy(true)
    setSaved(false)
    setError(null)
    try {
      const updated = await api.companies.setDomain(company.id, {
        subdomain: subdomain.trim(),
        domain: domain.trim() ? domain.trim() : null,
      })
      onSaved(updated)
      setSaved(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('409')) setError(t('domains.conflict'))
      else setError(t('domains.invalid'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem', marginTop: '0.75rem' }}>
      <h3>{company.name}</h3>
      <Field
        id={`subdomain-${company.id}`}
        label={t('domains.subdomain')}
        value={subdomain}
        onChange={(e) => {
          setSubdomain(e.target.value)
          setSaved(false)
          setError(null)
        }}
        required
      />
      <Field
        id={`domain-${company.id}`}
        label={t('domains.customDomain')}
        placeholder={t('domains.placeholder')}
        value={domain}
        onChange={(e) => {
          setDomain(e.target.value)
          setSaved(false)
          setError(null)
        }}
      />
      {error && <p role="alert">{error}</p>}
      {saved && <p className="ds-note">{t('domains.saved')}</p>}
      <div>
        <Button disabled={busy} onClick={() => void submit()}>
          {t(busy ? 'common.loading' : 'domains.save')}
        </Button>
      </div>
    </div>
  )
}

export default function DomainsPage() {
  const { t } = useI18n()
  const [rows, setRows] = useState<Company[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api.companies
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
  }, [])

  function handleSaved(updated: Company) {
    setRows((prev) => prev?.map((c) => (c.id === updated.id ? updated : c)))
  }

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('superadmin.domains')}</h1>
      </div>

      {failed ? (
        <p role="alert">{t('domains.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={rows}
          columns={[
            [
              'companies.name',
              (c) => (
                <strong className="ds-name">
                  <Globe size={17} />
                  {c.name}
                </strong>
              ),
            ],
            ['domains.subdomain', (c) => c.subdomain],
            ['domains.customDomain', (c) => c.domain ?? '—'],
            ['companies.status', (c) => <Badge status={c.status} />],
          ]}
          details={(c) => <DomainEditor key={c.id} company={c} onSaved={handleSaved} />}
        />
      )}
    </section>
  )
}
