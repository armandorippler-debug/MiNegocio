import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'

const LoginPage: React.FC = () => {
  const { t } = useI18n()
  const { login } = useAuth()

  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string

    const mockUser = {
      id: 'user-1',
      companyId: 'company-1',
      email,
      role: 'company_admin' as const,
      name: 'Usuario Demo',
      phone: '',
      status: 'active' as const,
      permissions: ['dashboard.read', 'products.read', 'products.write'],
      language: 'es' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    login(mockUser)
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
    </div>
  )
}

export default LoginPage