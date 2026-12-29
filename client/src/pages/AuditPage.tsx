import { useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { DataTable } from '../components/ui/System'
import type { ActivityLog, Company } from '../../../shared/types'

export default function AuditPage() {
  const { t, language } = useI18n()
  const [logs, setLogs] = useState<ActivityLog[]>()
  const [companies, setCompanies] = useState<Company[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([
      api.audit.list(),
      api.companies.list().catch(() => [] as Company[]),
    ])
      .then(([logList, companyList]) => {
        setLogs(logList)
        setCompanies(companyList)
      })
      .catch(() => setFailed(true))
  }, [])

  const companyName = (id: string | null) =>
    id ? companies.find((c) => c.id === id)?.name ?? id : '—'

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(language === 'es' ? 'es-PY' : 'pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso))

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('superadmin.audit')}</h1>
      </div>

      {failed ? (
        <p role="alert">{t('audit.loadError')}</p>
      ) : !logs ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={logs}
          columns={[
            [
              'audit.action',
              (log) => (
                <strong className="ds-name">
                  <History size={17} />
                  {log.action}
                </strong>
              ),
            ],
            ['audit.entity', (log) => log.entity],
            ['audit.company', (log) => companyName(log.companyId)],
            ['audit.user', (log) => log.userId],
            ['audit.date', (log) => formatDate(log.createdAt)],
          ]}
          details={(log) => (
            <>
              <h3>{log.action}</h3>
              <p>
                {t('audit.entity')}: {log.entity} ({log.entityId})
              </p>
              <p>
                {t('audit.company')}: {companyName(log.companyId)}
              </p>
              <p>
                {t('audit.user')}: {log.userId}
              </p>
              <p>
                {t('audit.date')}: {formatDate(log.createdAt)}
              </p>
              {log.metadata && (
                <>
                  <h4>{t('audit.metadata')}</h4>
                  <pre style={{ fontSize: '0.75rem', overflowX: 'auto', marginTop: '0.25rem' }}>
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                </>
              )}
            </>
          )}
        />
      )}
    </section>
  )
}
