import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut } from 'lucide-react'
import { Brand, Preferences } from '../components/ui/System'
import { StoreBrand } from '../components/ui/StoreBrand'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { useStoreTabMeta } from '../utils/storeTabMeta'
import type { CompanySettings } from '../../../shared/types'

export default function BuyerLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const { t } = useI18n()
  const [store, setStore] = useState<{
    name: string
    slug: string
    settings: CompanySettings
  } | null>(null)

  useEffect(() => {
    api.buyer
      .store()
      .then((s) => setStore({ name: s.name, slug: s.slug, settings: s.settings }))
      .catch(() => setStore(null))
  }, [])

  useStoreTabMeta(
    store ? `${t('store.profile')} · ${store.name}` : null,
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

  return (
    <div className="ds ds-buyer sf-page" data-theme="light" style={whiteLabelStyle}>
      <header className="sf-header" style={headerStyle}>
        <div className="sf-wrap sf-header-inner">
          {store ? (
            <Link className="ds-brand" to={`/loja/${store.slug}`}>
              <StoreBrand
                name={store.name}
                logo={store.settings.logo}
                logoWide={store.settings.logoWide}
                showStoreName={store.settings.showStoreName}
              />
            </Link>
          ) : (
            <Brand />
          )}

          <div className="sf-header-actions">
            {store && (
              <Link
                className="ds-btn quiet"
                to={`/loja/${store.slug}`}
                style={{
                  background: 'transparent',
                  borderColor: 'transparent',
                  color: 'inherit',
                }}
              >
                <ArrowLeft size={16} />
                <span>{t('storefront.backToStore')}</span>
              </Link>
            )}
            <Preferences showTheme={false} />
            <button
              type="button"
              className="ds-icon"
              onClick={() => {
                const target = store?.slug ? `/loja/${store.slug}` : '/'
                void logout().finally(() => navigate(target, { replace: true }))
              }}
              title={t('auth.logout')}
              aria-label={t('auth.logout')}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="sf-wrap" style={{ paddingBlock: '1.5rem' }}>
        {children}
      </main>
    </div>
  )
}
