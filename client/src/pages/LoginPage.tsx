import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'

const LoginPage: React.FC = () => {
  const { t } = useI18n()
  const { login, demoAccounts } = useAuth()
  const navigate = useNavigate()

  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string

    const account = demoAccounts.find((a) => a.email === email)
    if (!account) {
      alert(t('auth.invalidCredentials'))
      return
    }

    const user = {
      id: account.id,
      companyId: account.companyId,
      email: account.email,
      role: account.role,
      name: account.name,
      phone: '',
      status: 'active' as const,
      permissions: [],
      language: (account as any).language || 'es',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const token = btoa(JSON.stringify({ id: account.id, companyId: account.companyId, role: account.role }))
    login(user, token)
    if (account.role === 'super_admin') {
      navigate('/superadmin', { replace: true })
    } else if (account.role === 'buyer') {
      navigate('/store', { replace: true })
    } else {
      navigate('/dashboard', { replace: true })
    }
  }

  const handleDemoLogin = (accountId: string) => {
    const account = demoAccounts.find((a) => a.id === accountId)
    if (!account) return

    const user = {
      id: account.id,
      companyId: account.companyId,
      email: account.email,
      role: account.role,
      name: account.name,
      phone: '',
      status: 'active' as const,
      permissions: [],
      language: (account as any).language || 'es',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const token = btoa(JSON.stringify({ id: account.id, companyId: account.companyId, role: account.role }))
    login(user, token)
    if (account.role === 'super_admin') {
      navigate('/superadmin', { replace: true })
    } else if (account.role === 'buyer') {
      navigate('/store', { replace: true })
    } else {
      navigate('/dashboard', { replace: true })
    }
  }

  return (
    <div className="login-page">
      <form onSubmit={handleLogin} className="login-form">
        <h2>{t('auth.login')}</h2>
        <div className="form-group">
          <label>{t('auth.email')}</label>
          <input type="email" name="email" required />
        </div>
        <div className="form-group">
          <label>{t('auth.password')}</label>
          <input type="password" name="password" required />
        </div>
        <button type="submit" className="btn-primary">{t('auth.login')}</button>
        <p>{t('auth.noAccount')} <a href="/signup">{t('auth.signUp')}</a></p>
      </form>

      {import.meta.env.DEV && demoAccounts.length > 0 && (
        <div className="demo-accounts">
          <h3>{t('auth.demoAccounts')}</h3>
          {demoAccounts.map((account) => (
            <button
              key={account.id}
              type="button"
              className="btn-demo"
              onClick={() => handleDemoLogin(account.id)}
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