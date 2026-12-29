import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, Field, Preferences } from '../components/ui/System'
import { StoreBrand } from '../components/ui/StoreBrand'
import { useStoreTabMeta } from '../utils/storeTabMeta'
import type { CompanySettings } from '../../../shared/types'

export default function BuyerRegisterPage({
  initialTab = 'register',
}: {
  initialTab?: 'login' | 'register'
}) {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { applySession } = useAuth()
  const { t } = useI18n()

  const prefill = (location.state ?? {}) as {
    name?: string
    email?: string
    phone?: string
    address?: string
    city?: string
  }

  const [tab, setTab] = useState<'login' | 'register'>(initialTab)
  const [store, setStore] = useState<{
    id: string
    name: string
    slug: string
    settings: CompanySettings
  } | null>(null)
  const [name, setName] = useState(prefill.name ?? '')
  const [email, setEmail] = useState(prefill.email ?? '')
  const [phone, setPhone] = useState(prefill.phone ?? '')
  const [address, setAddress] = useState(prefill.address ?? '')
  const [city, setCity] = useState(prefill.city ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setTab(initialTab)
    setError(null)
  }, [initialTab])

  useEffect(() => {
    api.storefront
      .get(slug)
      .then((res) =>
        setStore({
          id: res.store.id,
          name: res.store.name,
          slug: res.store.slug,
          settings: res.store.settings,
        }),
      )
      .catch(() => setStore(null))
  }, [slug])

  useStoreTabMeta(
    store
      ? `${tab === 'login' ? t('storefront.signIn') : t('storefront.createAccount')} · ${store.name}`
      : null,
    store?.settings.favicon || store?.settings.logo,
  )

  const primary = store?.settings.primaryColor || ''
  const secondary = store?.settings.secondaryColor || ''
  const whiteLabelStyle =
    primary || secondary
      ? ({
          ...(primary
            ? {
                '--color-primary': primary,
                '--color-primary-soft': `color-mix(in srgb, ${primary} 12%, transparent)`,
                '--color-focus': `color-mix(in srgb, ${primary} 28%, transparent)`,
              }
            : {}),
          ...(secondary
            ? {
                '--color-primary-hover': secondary,
                '--sf-secondary': secondary,
              }
            : {}),
        } as CSSProperties)
      : undefined

  const headerStyle =
    store?.settings.headerBgColor || store?.settings.headerTextColor
      ? ({
          ...(store.settings.headerBgColor ? { background: store.settings.headerBgColor } : {}),
          ...(store.settings.headerTextColor ? { color: store.settings.headerTextColor } : {}),
        } as CSSProperties)
      : undefined

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !slug) return
    setBusy(true)
    setError(null)
    try {
      const res =
        tab === 'login'
          ? await api.storefront.login(slug, { email, password })
          : await api.storefront.register(slug, {
              name,
              email,
              phone,
              password,
              address,
              city,
            })
      applySession(res.token, res.user)
      navigate(`/loja/${slug}/conta`, { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      if (tab === 'login') {
        setError(t('storefront.invalidCredentials'))
      } else {
        setError(msg.includes('409') ? t('storefront.emailInUse') : t('users.saveError'))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds sf-page" data-theme="light" style={whiteLabelStyle}>
      <header className="sf-header" style={headerStyle}>
        <div className="sf-wrap sf-header-inner">
          <Link className="ds-brand" to={`/loja/${slug}`}>
            <StoreBrand
              name={store?.name ?? t('app.name')}
              logo={store?.settings.logo}
              logoWide={store?.settings.logoWide}
              showStoreName={store?.settings.showStoreName}
            />
          </Link>
          <div className="sf-header-actions">
            <Link className="ds-btn quiet" to={`/loja/${slug}`}>
              <ArrowLeft size={16} />
              <span>{t('storefront.backToStore')}</span>
            </Link>
            <Preferences showTheme={false} />
          </div>
        </div>
      </header>

      <main className="sf-wrap" style={{ paddingBlock: '2rem' }}>
        <div className="card ds-form" style={{ maxWidth: '520px', marginInline: 'auto' }}>
          <div className="sf-editor-tabs" role="tablist" style={{ marginBottom: 0 }}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login')
                setError(null)
              }}
            >
              {t('storefront.signIn')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register')
                setError(null)
              }}
            >
              {t('storefront.createAccount')}
            </button>
          </div>

          <div>
            <h2 style={{ margin: 0 }}>
              {tab === 'login' ? t('storefront.signIn') : t('storefront.createAccount')}
            </h2>
            <small style={{ color: 'var(--color-text-secondary)' }}>
              {(tab === 'login'
                ? t('storefront.signInSub')
                : t('storefront.createAccountSub')
              ).replace('{{store}}', store?.name ?? t('app.name'))}
            </small>
          </div>

          <form className="ds-form" onSubmit={handleSubmit}>
            <div className="ds-form-grid">
              {tab === 'register' && (
                <>
                  <Field
                    id="br-name"
                    label={t('storefront.customerName')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Field
                    id="br-phone"
                    label={t('storefront.customerPhone')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </>
              )}
              <div className="ds-form-span">
                <Field
                  id="br-email"
                  type="email"
                  label={t('customers.email')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {tab === 'register' && (
                <>
                  <Field
                    id="br-addr"
                    label={t('storefront.address')}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                  <Field
                    id="br-city"
                    label={t('storefront.city')}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </>
              )}
              <div className="ds-form-span">
                <Field
                  id="br-pass"
                  type="password"
                  minLength={tab === 'register' ? 6 : 1}
                  label={tab === 'register' ? t('storefront.passwordLabel') : t('auth.password')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            {error && <p role="alert">{error}</p>}

            <div className="ds-form-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              {import.meta.env.DEV && tab === 'login' && (store?.id === 'company-py-1' || store?.id === 'company-br-1') ? (
                <Button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    const demoEmail =
                      store.id === 'company-br-1'
                        ? 'comprador@techstore.com.br'
                        : 'comprador@bellezapara.com.py'
                    setEmail(demoEmail)
                    setPassword('comprador123')
                    setBusy(true)
                    setError(null)
                    try {
                      const res = await api.storefront.login(slug, {
                        email: demoEmail,
                        password: 'comprador123',
                      })
                      applySession(res.token, res.user)
                      navigate(`/loja/${slug}/conta`, { replace: true })
                    } catch {
                      setError(t('storefront.invalidCredentials'))
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  {t('storefront.demoBuyer')}
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={busy}>
                {t(
                  busy
                    ? 'common.loading'
                    : tab === 'login'
                      ? 'storefront.signIn'
                      : 'storefront.createAccount',
                )}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  )
}
