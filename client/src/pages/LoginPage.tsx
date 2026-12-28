import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'

import { useState } from 'react'
import { home } from '../components/auth/ProtectedRoute'
import { useEffect } from 'react'

const LoginPage = () => {
  const [demoAccounts, setAccounts] = useState<
    { email: string; password: string; name: string; id: string }[]
  >([])
  useEffect(() => {
    if (import.meta.env.DEV)
      void import('../../../shared/mockData').then((m) => setAccounts([...m.DEMO_ACCOUNTS]))
  }, [])
  const { t } = useI18n()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  async function submit(email: string, password: string) {
    if (busy || !import.meta.env.DEV) return
    setBusy(true)
    setError(false)
    try {
      const user = await login(email, password)
      navigate(home(user), { replace: true })
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    void submit(String(form.get('email')), String(form.get('password')))
  }
  if (!import.meta.env.DEV) return <p role="alert">{t('auth.unavailable')}</p>
  return (
    <div className="login-page">
      {error && <p role="alert">{t('auth.invalidCredentials')}</p>}
      <form onSubmit={handleLogin} className="login-form">
        <h2>{t('auth.login')}</h2>
        <div className="form-group">
          <label htmlFor="email">{t('auth.email')}</label>
          <input id="email" type="email" name="email" required />
        </div>
        <div className="form-group">
          <label htmlFor="password">{t('auth.password')}</label>
          <input id="password" type="password" name="password" required />
        </div>
        <button disabled={busy} type="submit" className="btn-primary">
          {t('auth.login')}
        </button>
        <p>
          {t('auth.noAccount')} <a href="/signup">{t('auth.signUp')}</a>
        </p>
      </form>

      {import.meta.env.DEV && demoAccounts.length > 0 && (
        <div className="demo-accounts">
          <h3>{t('auth.demoAccounts')}</h3>
          {demoAccounts.map((account) => (
            <button
              disabled={busy}
              key={account.id}
              type="button"
              className="btn-demo"
              onClick={() => submit(account.email, account.password)}
            >
              {account.name} ({account.email})
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default LoginPage
