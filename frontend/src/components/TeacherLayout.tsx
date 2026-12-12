import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import LanguageMenu from './LanguageMenu'
import ThemeToggle from './ThemeToggle'
import AppLogo from './AppLogo'
import PresentPanel from './PresentPanel'
import { PRESENT_EVENT, type PresentApp, type PresentRequest } from '../lib/present'
import MicrosoftTutorial, { type App as TutorialApp } from './MicrosoftTutorial'
import { Logo, PageLoader } from './ui'
import './TeacherLayout.css'
import { t } from '../lib/i18n'
import { initials } from '../lib/format'

/**
 * Gabarit des pages enseignant : barre du haut (logo, langue, thème, compte) et menu à gauche
 * (activités, historique, intégrations). Le menu se replie avec la flèche ; dans l'éditeur il est replié
 * par défaut. Sur téléphone, il devient un tiroir ouvert par le bouton ☰.
 */
const COLLAPSE_KEY = 'qf-sidebar-collapsed'

export default function TeacherLayout() {
  const { teacher, loading, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const editor = pathname.startsWith('/activities/')
  const [tutorial, setTutorial] = useState<TutorialApp | null>(null)
  const [present, setPresent] = useState<PresentRequest | null>(null)
  // Menu de gauche replié (icônes seules) : choix mémorisé sur cet appareil.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  // Dans l'éditeur, le menu est replié par défaut (icônes seules) pour laisser la place aux trois colonnes.
  const [editorExpanded, setEditorExpanded] = useState(false)
  const isCollapsed = editor ? !editorExpanded : collapsed
  const toggleMenu = () => (editor ? setEditorExpanded((e) => !e) : toggleCollapsed())
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        /* choix non mémorisé */
      }
      return !c
    })

  // Les autres pages (menu « ⋯ » d'une activité…) peuvent ouvrir le panneau « Présenter dans … ».
  useEffect(() => {
    const onPresent = (e: Event) => {
      setMenuOpen(false)
      setPresent((e as CustomEvent<PresentRequest>).detail)
    }
    window.addEventListener(PRESENT_EVENT, onPresent)
    return () => window.removeEventListener(PRESENT_EVENT, onPresent)
  }, [])

  // Sur téléphone, le menu se referme dès qu'on change de page.
  useEffect(() => setMenuOpen(false), [pathname])

  if (loading) return <PageLoader />
  if (!teacher) return <Navigate to="/login" replace />

  // Activité ouverte dans l'éditeur : présélectionnée dans le panneau.
  const editedId = pathname.match(/^\/activities\/([^/]+)\/edit/)?.[1]
  const openPresent = (app: PresentApp) => {
    setMenuOpen(false)
    setPresent({ app, activityId: editedId })
  }
  const openTutorial = (app: TutorialApp) => {
    setPresent(null)
    setTutorial(app)
  }

  return (
    <div className={`teacher-shell ${editor ? 'is-editor' : ''} ${menuOpen ? 'menu-open' : ''} ${isCollapsed ? 'is-collapsed' : ''}`}>
      <header className="app-header teacher-header">
        <div className="app-header-inner">
          <button
            type="button"
            className="teacher-menu-toggle"
            aria-label={t("Menu")}
            aria-expanded={menuOpen}
            aria-controls="teacher-sidebar"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <NavLink to="/dashboard" className="brand">
            <Logo /> QuizFlow
          </NavLink>
          <div className="user-menu">
            <LanguageMenu />
            <ThemeToggle />
            <NavLink to="/settings" className="teacher-account" title={t("Réglages du compte")}>
              <span className="teacher-avatar" aria-hidden="true">{initials(teacher.displayName)}</span>
              <span className="teacher-name">{teacher.displayName}</span>
            </NavLink>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              {t("Déconnexion")}
            </button>
          </div>
        </div>
      </header>

      <div className="teacher-body">
        <aside id="teacher-sidebar" className="teacher-sidebar">
          <button
            type="button"
            className="teacher-sidebar__collapse"
            onClick={toggleMenu}
            aria-expanded={!isCollapsed}
            aria-controls="teacher-sidebar"
            aria-label={isCollapsed ? t("Déplier le menu") : t("Replier le menu")}
            title={isCollapsed ? t("Déplier le menu") : t("Replier le menu")}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <nav className="teacher-nav" aria-label={t("Navigation de l’espace animateur")}>
            <NavLink to="/dashboard" title={t("Mes activités")}>
              <span className="teacher-nav__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 20V10M12 20V4M18 20v-6" /></svg>
              </span>
              <span className="teacher-nav__label">{t("Mes activités")}</span>
            </NavLink>
            <NavLink to="/history" title={t("Historique")}>
              <span className="teacher-nav__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              </span>
              <span className="teacher-nav__label">{t("Historique")}</span>
            </NavLink>
            <NavLink to="/settings" title={t("Réglages")}>
              <span className="teacher-nav__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
              </span>
              <span className="teacher-nav__label">{t("Réglages")}</span>
            </NavLink>
          </nav>

          <div className="teacher-nav__group">
            <p className="teacher-nav__title">{t("Présenter dans")}</p>
            <button type="button" className="teacher-nav__app" title="PowerPoint" onClick={() => openPresent('ppt')}>
              <AppLogo app="powerpoint" name="PowerPoint" size={24} decorative />
              <span className="teacher-nav__label">PowerPoint</span>
            </button>
            <button type="button" className="teacher-nav__app" title="Microsoft Teams" onClick={() => openPresent('teams')}>
              <AppLogo app="teams" name="Microsoft Teams" size={24} decorative />
              <span className="teacher-nav__label">Microsoft Teams</span>
            </button>
            <button type="button" className="teacher-nav__app" title="Google Meet" onClick={() => openPresent('meet')}>
              <AppLogo app="meet" name="Google Meet" size={24} decorative />
              <span className="teacher-nav__label">Google Meet</span>
            </button>
          </div>
        </aside>
        <button type="button" className="teacher-sidebar-backdrop" aria-label={t("Fermer le menu")} tabIndex={-1} onClick={() => setMenuOpen(false)} />
        <main className="container teacher-main">
          <Outlet />
        </main>
      </div>
      <PresentPanel request={present} onClose={() => setPresent(null)} onTutorial={openTutorial} />
      <MicrosoftTutorial open={tutorial !== null} initialApp={tutorial ?? 'ppt'} onClose={() => setTutorial(null)} />
    </div>
  )
}
