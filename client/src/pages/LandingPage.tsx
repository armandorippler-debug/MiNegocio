import { useState, useEffect, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  Shirt,
  Flower2,
  Headphones,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Globe2,
  Menu,
  Palette,
  ShieldCheck,
  Store,
  UsersRound,
  X,
} from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import { home } from '../components/auth/ProtectedRoute'
import ShopIllustration from './ShopIllustration'
import './landing.css'

const colors = [
  ['blue', '#2859ed', '#173db2'],
  ['green', '#008676', '#00594e'],
  ['purple', '#8046d8', '#5620a3'],
  ['red', '#dd4939', '#9c2b21'],
]
const segments = [
  ['fashion', Shirt],
  ['beauty', Flower2],
  ['tech', Headphones],
] as const
const features = [
  ['brand', Palette],
  ['team', UsersRound],
  ['control', ShieldCheck],
] as const

export default function LandingPage() {
  const { language, setLanguage, t } = useI18n()
  const { user } = useAuth()
  const [choice, setChoice] = useState(0)
  const [open, setOpen] = useState(false)
  const access = user ? home(user) : '/login'
  const canEnter = import.meta.env.DEV || !!user
  const tr = (key: string) => t('landing.' + key)
  useEffect(() => {
    document.documentElement.lang = language
    document.title = t('app.name') + ' — ' + t('app.tagline')
  }, [language, t])
  const logo = (
    <a className="mn-logo" href="#inicio" onClick={() => setOpen(false)}>
      <span>
        <Store size={23} strokeWidth={2.2} />
      </span>
      {t('app.name')}
    </a>
  )
  return (
    <div className="mn" id="inicio">
      <header>
        <div className="mn-width mn-nav">
          {logo}
          <nav id="mn-links" className={open ? 'is-open' : ''} onClick={() => setOpen(false)}>
            {['preview', 'features', 'audience', 'guide', 'faq'].map((k) => (
              <a key={k} href={'#' + k}>
                {tr(k)}
              </a>
            ))}
          </nav>
          <div className="mn-actions">
            <label className="mn-language">
              <Globe2 size={17} />
              <select
                aria-label={t('common.language')}
                value={language}
                onChange={(e) => setLanguage(e.target.value === 'es' ? 'es' : 'pt-BR')}
              >
                <option value="es">{tr('es')}</option>
                <option value="pt-BR">{tr('pt')}</option>
              </select>
              <ChevronDown size={14} />
            </label>
            {canEnter && (
              <Link className="mn-login" to={access}>
                {user ? tr('panel') : tr('enter')}
                <ArrowUpRight size={17} />
              </Link>
            )}
            <button
              className="mn-menu"
              aria-label={tr('menu')}
              aria-expanded={open}
              aria-controls="mn-links"
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="mn-width mn-hero">
          <div className="mn-copy">
            <p className="mn-kicker">
              <span />
              {tr('category')}
            </p>
            <h1>
              {tr('line1')}
              <br />
              <em>{tr('line2')}</em>
            </h1>
            <p className="mn-desc">{tr('description')}</p>
            <div className="mn-cta">
              {canEnter ? (
                <Link className="mn-primary" to={access}>
                  {user ? tr('panel') : tr('demo')}
                  <ArrowRight size={20} />
                </Link>
              ) : (
                <a className="mn-primary" href="#preview">
                  {tr('preview')}
                  <ArrowRight size={20} />
                </a>
              )}
              <a className="mn-more" href="#features">
                {tr('more')} <ChevronDown size={17} />
              </a>
            </div>
          </div>
          <div
            id="preview"
            className="mn-preview"
            style={{ '--accent': colors[choice][1], '--ink': colors[choice][2] } as CSSProperties}
          >
            <ShopIllustration />
            <div className="mn-picker" role="group" aria-label={tr('try')}>
              {tr('try')}
              {colors.map(([key, tone], i) => (
                <button
                  key={key}
                  type="button"
                  title={tr(key)}
                  aria-label={tr(key)}
                  aria-pressed={choice === i}
                  style={{ background: tone }}
                  onClick={() => setChoice(i)}
                >
                  {choice === i && <Check size={16} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section id="features" className="mn-band">
          <div className="mn-width mn-features">
            {features.map(([key, Icon]) => (
              <article key={key}>
                <span>
                  <Icon size={23} />
                </span>
                <div>
                  <h2>{tr(key)}</h2>
                  <p>{tr(key + 'Text')}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="audience" className="mn-width mn-audience">
          <h2>{tr('audienceTitle')}</h2>
          <div className="mn-segments">
            {segments.map(([key, Icon]) => (
              <article key={key}>
                <Icon aria-hidden="true" size={34} strokeWidth={1.7} />
                <h3>{tr(key)}</h3>
                <p>{tr(key + 'Text')}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="guide" className="mn-width mn-guide">
          <div>
            <h2>{tr('guideTitle')}</h2>
            {canEnter && (
              <Link className="mn-primary" to={access}>
                {user ? tr('panel') : tr('demo')}
                <ArrowRight size={18} />
              </Link>
            )}
          </div>
          <ol>
            {[1, 2, 3].map((n) => (
              <li key={n}>
                <span aria-hidden="true">{n}</span>
                <div>
                  <h3>{tr('step' + n)}</h3>
                  <p>{tr('body' + n)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section id="faq" className="mn-width mn-faq">
          <h2>{tr('faq')}</h2>
          <div>
            {[1, 2, 3, 4].map((i) => (
              <details key={i}>
                <summary>
                  {tr('q' + i)}
                  <ChevronDown size={19} />
                </summary>
                <p>{tr('a' + i)}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="mn-width">
          {logo}
          <a href="#inicio">{tr('top')} ↑</a>
        </div>
      </footer>
    </div>
  )
}
