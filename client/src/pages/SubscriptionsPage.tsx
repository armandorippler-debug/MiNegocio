import { useEffect, useState } from 'react'
import { CreditCard } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, DataTable } from '../components/ui/System'
import type { Company, Plan, Subscription } from '../../../shared/types'

export default function SubscriptionsPage() {
  const { hasPermission } = useAuth()
  const { t } = useI18n()
  const [subs, setSubs] = useState<Subscription[]>()
  const [companies, setCompanies] = useState<Company[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [failed, setFailed] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api.subscriptions.list(),
      api.companies.list().catch(() => [] as Company[]),
      api.plans.list().catch(() => [] as Plan[]),
    ])
      .then(([s, c, p]) => {
        setSubs(s)
        setCompanies(c)
        setPlans(p)
      })
      .catch(() => setFailed(true))
  }, [])

  const companyName = (id: string) => companies.find((c) => c.id === id)?.name ?? id
  const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id

  async function changePlan(subId: string, planId: string) {
    setSavingId(subId)
    try {
      const updated = await api.subscriptions.update(subId, { planId })
      setSubs((prev) => prev?.map((s) => (s.id === subId ? updated : s)))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="dashboard-page">
      <div className="ds-page-head">
        <h1>{t('subscriptions.title')}</h1>
      </div>

      {failed ? (
        <p role="alert">{t('subscriptions.loadError')}</p>
      ) : !subs ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <DataTable
          rows={subs}
          columns={[
            [
              'subscriptions.company',
              (s) => (
                <strong className="ds-name">
                  <CreditCard size={17} />
                  {companyName(s.companyId)}
                </strong>
              ),
            ],
            ['subscriptions.plan', (s) => planName(s.planId)],
            ['subscriptions.productsCount', (s) => s.productsCount],
            ['subscriptions.usersCount', (s) => s.usersCount],
            ['subscriptions.status', (s) => <Badge status={s.status} />],
          ]}
          details={(s) => (
            <>
              <h3>{companyName(s.companyId)}</h3>
              <p>
                {t('subscriptions.plan')}: {planName(s.planId)}
              </p>
              <p>
                {t('subscriptions.storageUsed')}: {s.storageUsed} MB
              </p>
              <p>
                {t('subscriptions.productsCount')}: {s.productsCount}
              </p>
              <p>
                {t('subscriptions.usersCount')}: {s.usersCount}
              </p>
              {hasPermission('subscription.manage') && plans.length > 0 && (
                <div className="ds-field" style={{ marginTop: '0.75rem' }}>
                  <label htmlFor={`plan-${s.id}`}>{t('subscriptions.changePlan')}</label>
                  <div>
                    <select
                      id={`plan-${s.id}`}
                      value={s.planId}
                      disabled={savingId === s.id}
                      onChange={(e) => void changePlan(s.id, e.target.value)}
                    >
                      {plans
                        .filter((p) => p.active)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  {savingId === s.id && (
                    <Button disabled className="quiet">
                      {t('common.loading')}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        />
      )}
    </section>
  )
}
