import { useEffect, useState } from 'react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button } from '../components/ui/System'
import type { Company, Plan } from '../../../shared/types'

export default function ModulesPage() {
  const { t } = useI18n()
  const [companies, setCompanies] = useState<Company[]>()
  const [allModules, setAllModules] = useState<string[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [enabled, setEnabled] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    Promise.all([
      api.companies.list(),
      api.plans.list().catch(() => [] as Plan[]),
    ])
      .then(([companyList, planList]) => {
        setCompanies(companyList)
        const catalog = new Set<string>()
        for (const p of planList) for (const m of p.limits.modules) catalog.add(m)
        for (const c of companyList) for (const m of c.limits.modules) catalog.add(m)
        setAllModules([...catalog])
        if (companyList[0]) {
          setSelectedId(companyList[0].id)
          setEnabled(companyList[0].limits.modules)
        }
      })
      .catch(() => setFailed(true))
  }, [])

  function selectCompany(id: string) {
    setSelectedId(id)
    setSaved(false)
    const company = companies?.find((c) => c.id === id)
    setEnabled(company?.limits.modules ?? [])
  }

  function toggleModule(mod: string) {
    setSaved(false)
    setEnabled((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]))
  }

  async function save() {
    if (!selectedId || saving) return
    setSaving(true)
    setSaved(false)
    try {
      const updated = await api.companies.setModules(selectedId, enabled)
      setCompanies((prev) => prev?.map((c) => (c.id === selectedId ? updated : c)))
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('superadmin.modules')}</h1>
        {companies && selectedId && (
          <Button disabled={saving} onClick={() => void save()}>
            {t(saving ? 'common.loading' : 'modules.save')}
          </Button>
        )}
      </div>

      {failed ? (
        <p role="alert">{t('modules.loadError')}</p>
      ) : !companies ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <>
          <div className="card">
            <div className="ds-field" style={{ maxWidth: '360px' }}>
              <label htmlFor="module-company">{t('modules.selectCompany')}</label>
              <div>
                <select
                  id="module-company"
                  value={selectedId}
                  onChange={(e) => selectCompany(e.target.value)}
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.country})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {saved && <p className="ds-note">{t('modules.saved')}</p>}

          <div className="card">
            <ul className="permission-list">
              {allModules.map((mod) => (
                <li key={mod}>
                  <label className="permission-item">
                    <input
                      type="checkbox"
                      checked={enabled.includes(mod)}
                      onChange={() => toggleModule(mod)}
                    />
                    <span>{mod}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  )
}
