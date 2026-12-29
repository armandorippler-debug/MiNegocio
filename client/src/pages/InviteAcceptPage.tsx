import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, Field } from '../components/ui/System'

export default function InviteAcceptPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const { applySession } = useAuth()
  const { t } = useI18n()

  const [loading, setLoading] = useState(true)
  const [invalid, setInvalid] = useState(false)
  const [companyName, setCompanyName] = useState('')
  const [companyLogo, setCompanyLogo] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setInvalid(false)
    api
      .getInvite(token)
      .then((data) => {
        setCompanyName(data.companyName)
        setCompanyLogo(data.companyLogo)
        setEmail(data.email)
        setName(data.name)
        setPhone(data.phone)
      })
      .catch(() => setInvalid(true))
      .finally(() => setLoading(false))
  }, [token])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || password.length < 6) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.acceptInvite(token, { name, phone, password })
      applySession(res.token, res.user)
      navigate('/dashboard', { replace: true })
    } catch {
      setError(t('users.saveError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form" style={{ maxWidth: '440px', width: '100%' }}>
      {loading ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : invalid ? (
        <div className="card">
          <h2>{t('users.inviteTitle')}</h2>
          <p role="alert">{t('users.inviteInvalid')}</p>
        </div>
      ) : (
        <div className="card ds-form">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {companyLogo && (
              <img
                src={companyLogo}
                alt={companyName}
                style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'contain' }}
              />
            )}
            <div>
              <h2 style={{ margin: 0 }}>{t('users.inviteTitle')}</h2>
              <small style={{ color: 'var(--color-text-secondary)' }}>
                {t('users.inviteSubtitle').replace('{{company}}', companyName)}
              </small>
            </div>
          </div>
          <p className="ds-note">{email}</p>
          <form className="ds-form" onSubmit={submit}>
            <Field
              id="inv-name"
              label={t('users.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Field
              id="inv-phone"
              label={t('users.phone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Field
              id="inv-pass"
              type="password"
              minLength={6}
              label={t('users.invitePassword')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error && <p role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>
              {t(busy ? 'common.loading' : 'users.inviteSubmit')}
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
