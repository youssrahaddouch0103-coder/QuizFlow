import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import LanguageMenu from '../components/LanguageMenu'
import ThemeToggle from '../components/ThemeToggle'
import { Brand } from '../components/ui'
import AppLogo from '../components/AppLogo'
import { Menu, X, ChevronDown } from 'lucide-react'
import './LandingPage.css'
import FeatureTour from './landing/FeatureTour'
import Integrations from './landing/Integrations'
import HelpAssistant from './landing/HelpAssistant'
import { t } from '../lib/i18n'


export default function LandingPage() {
  const { teacher } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const join = (e: FormEvent) => {
    e.preventDefault()
    if (code.length === 6) navigate(`/join/${code}`)
  }

  const startLink = teacher ? '/dashboard' : '/register'

  return (
    <div className="landing">
      <header className={`landing-nav ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'is-menu-open' : ''}`}>
        <div className="landing-wrap landing-nav__inner">
          <Link to="/" className="brand landing-brand">
            <Brand />
          </Link>
          <nav id="landing-navigation" className="landing-nav__links" aria-label={t("Sections")} onClick={e => { if ((e.target as HTMLElement).closest('a')) setMenuOpen(false) }}>
            <a href="#decouvrir">{t("Fonctionnalités")}</a>
            <details className="landing-nav__dropdown">
              <summary>{t('Intégrations')}<ChevronDown size={15} aria-hidden="true" /></summary>
              <div className="landing-nav__dropdown-panel">
                {(['powerpoint', 'teams', 'meet'] as const).map(app => <Link key={app} to={`${teacher ? '/tools' : '/integrations'}/${app}`}><AppLogo app={app} name={app === 'powerpoint' ? 'PowerPoint' : app === 'teams' ? 'Microsoft Teams' : 'Google Meet'} size={22} decorative />{app === 'powerpoint' ? 'PowerPoint' : app === 'teams' ? 'Microsoft Teams' : 'Google Meet'}</Link>)}
                <a href="#integrations">{t('Toutes les intégrations')}</a>
              </div>
            </details>
            <button type="button" aria-expanded={helpOpen} onClick={() => { setHelpOpen(true); setMenuOpen(false) }}>
              {t("Aide")}
            </button>
            <div className="landing-nav__mobile-prefs"><LanguageMenu /><ThemeToggle /></div>
          </nav>
          <div className="landing-nav__actions">
            <div className="landing-nav__utilities"><LanguageMenu /><ThemeToggle /></div>
            {teacher ? (
              <Link to="/dashboard" className="btn btn-primary">
                {t("Mon espace")}
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">
                  {t("Se connecter")}
                </Link>
                <Link to="/register" className="btn btn-primary landing-hide-sm">
                  {t("Créer un compte")}
                </Link>
              </>
            )}
          </div>
          <button type="button" className="landing-nav__menu-toggle" aria-label={t('Menu')} aria-expanded={menuOpen} aria-controls="landing-navigation" onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-wrap landing-hero__inner">
            <form className="landing-join" onSubmit={join}>
              <label htmlFor="landing-code">{t("Rejoindre une session")}</label>
              <input
                id="landing-code"
                className="input"
                placeholder={t("Code à 6 caractères")}
                autoComplete="off"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
              <button className="btn btn-accent" disabled={code.length !== 6}>
                {t("Rejoindre")}
              </button>
              <Link to="/join" className="landing-join__scan">
                {t("Scanner un QR code")}
              </Link>
            </form>

            <h1>
              {t('Faites participer')} <span>{t('votre public.')}</span>
            </h1>
            <p className="landing-lead">{t("Quiz, sondages et brainstorming en direct. Votre public répond sur téléphone, dans sa langue ; l’IA vous aide à préparer et à analyser.")}</p>
            <Link to={startLink} className="btn btn-primary btn-lg">
              {teacher ? t("Mon espace") : t("Créer un compte")}
            </Link>
          </div>

        </section>

        <section id="decouvrir" className="landing-section landing-tour" aria-label={t("Fonctionnalités")}>
          <div className="landing-wrap">
            <FeatureTour teacher={!!teacher} />
          </div>
        </section>

        <section id="integrations" className="landing-section landing-integrations">
          <div className="landing-wrap">
            <h2>{t("Directement dans vos outils")}</h2>
            <Integrations />
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer__inner">
          <span className="brand landing-brand">
            <Brand />
          </span>
          <nav className="landing-footer__links" aria-label={t("Liens utiles")}>
            <button type="button" onClick={() => { setHelpOpen(true); setMenuOpen(false) }}>
              {t("Aide")}
            </button>
            <a href="#integrations">{t("Intégrations")}</a>
            <Link to="/join">{t("Rejoindre une session")}</Link>
            <Link to={teacher ? '/dashboard' : '/login'}>{teacher ? t("Mon espace") : t("Se connecter")}</Link>
          </nav>
        </div>
      </footer>

      <HelpAssistant open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  )
}
