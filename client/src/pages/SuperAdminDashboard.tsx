import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Boxes,
  Building,
  Building2,
  CircleCheck,
  PauseCircle,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, DataTable, Metric } from '../components/ui/System'
import { menuFor } from '../layouts/navigation'
import type { Company, Plan } from '../../../shared/types'

export default function SuperAdminDashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const [companies, setCompanies] = useState<Company[]>()
  const [plans, setPlans] = useState<Plan[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([
      api.companies.list(),
      api.plans.list().catch(() => [] as Plan[]),
    ])
      .then(([companyList, planList]) => {
        setCompanies(companyList)
        setPlans(planList)
      })
      .catch(() => setFailed(true))
  }, [])

  const links = menuFor(user).filter(([path]) => path !== '/superadmin')

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('superadmin.dashboard')}</h1>
        <Link className="ds-btn quiet" to="/superadmin/companies">
          {t('companies.title')}
          <ArrowUpRight size={17} />
        </Link>
      </div>

      {failed ? (
        <p role="alert">{t('companies.loadError')}</p>
      ) : !companies ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <>
          <div className="dashboard-grid">
            <Metric
              icon={Building2}
              title={t('superadmin.totalCompanies')}
              value={companies.length}
            />
            <Metric
              icon={CircleCheck}
              title={t('superadmin.activeCompanies')}
              value={companies.filter((c) => c.status === 'active').length}
            />
            <Metric
              icon={PauseCircle}
              title={t('superadmin.suspendedCompanies')}
              value={companies.filter((c) => c.status === 'suspended').length}
            />
            <Metric
              icon={Boxes}
              title={t('plans.title')}
              value={plans.filter((p) => p.active).length}
            />
          </div>

          {!!links.length && (
            <>
              <h2>{t('ui.shortcuts')}</h2>
              <div className="ds-links">
                {links.map(([path, key, Icon]) => (
                  <Link key={path} to={path}>
                    <Icon size={20} />
                    {t(key)}
                    <ArrowUpRight size={17} />
                  </Link>
                ))}
              </div>
            </>
          )}

          <h2>{t('companies.title')}</h2>
          <DataTable
            rows={companies}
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
            details={(c) => (
              <>
                <h3>{c.name}</h3>
                <p>{c.legalName}</p>
                <p>{c.taxId}</p>
                <p>{c.email}</p>
                <p>{c.phone}</p>
                <p>{c.address}</p>
                <p>{c.timezone}</p>
              </>
            )}
          />
        </>
      )}
    </section>
  )
}
