import { useI18n } from '../contexts/I18nContext'

const LandingPage: React.FC = () => {
  const { t } = useI18n()

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="container">
          <h1>{t('app.name')}</h1>
          <p>{t('app.tagline')}</p>
          <nav>
            <a href="/login">{t('auth.login')}</a>
          </nav>
        </div>
      </header>
      <main className="landing-main">
        <div className="container">
          <section className="hero">
            <h2>{t('dashboard.title')}</h2>
            <p>{t('app.tagline')}</p>
          </section>
        </div>
      </main>
    </div>
  )
}

export default LandingPage