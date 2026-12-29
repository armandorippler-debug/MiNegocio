import {ArrowRight,Eye,EyeOff,ChevronDown,Users} from 'lucide-react'
import {Field,Button} from '../components/ui/System'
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
  const [visible,setVisible]=useState(false)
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
  return <div className="login-page"><h1>{t('ui.welcome')}</h1><p>{t('ui.intro')}</p>
 <form onSubmit={handleLogin}>
 <Field label={t('auth.email')} id="email" type="email" name="email" autoComplete="username" required/>
 <Field label={t('auth.password')} id="password" name="password" type={visible?'text':'password'} autoComplete="current-password" required action={<button className="ds-icon" type="button" aria-label={t(visible?'ui.hide':'ui.show')} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button>}/>
 {error&&<p role="alert">{t('auth.invalidCredentials')}</p>}
 <Button disabled={busy} type="submit">{t(busy?'common.loading':'auth.login')}<ArrowRight size={18}/></Button>
 </form>
 {demoAccounts.length>0&&<details className="ds-demo"><summary><Users size={18}/>{t('auth.demoAccounts')}<ChevronDown size={18}/></summary>
 <p>{t('ui.hint')}</p><div>{demoAccounts.map(account=><button className="btn-demo" key={account.id} disabled={busy} onClick={()=>submit(account.email,account.password)}><strong>{account.name}</strong><small>{account.email}</small></button>)}</div></details>}
 </div>
}
export default LoginPage
