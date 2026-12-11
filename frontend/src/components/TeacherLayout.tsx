import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import LanguageMenu from './LanguageMenu'
import ThemeToggle from './ThemeToggle'
import MicrosoftTutorial, { type App as TutorialApp } from './MicrosoftTutorial'
import { Logo, PageLoader } from './ui'
import './TeacherLayout.css'
import { t } from '../lib/i18n'

/** Initiales affichées dans la pastille du compte (« Youssra Haddouch » → « YH »). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 1)
  return letters.toUpperCase()
}

/**
 * Gabarit des pages enseignant : barre du haut (logo, langue, thème, compte) et menu à gauche
 * (activités, historique, intégrations). Dans l'éditeur, le menu est caché pour laisser la place
 * à l'assistant IA : le bouton ☰ l'ouvre par-dessus la page.
 */
export default function TeacherLayout() {
  const { teacher, loading, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [tutorial, setTutorial] = useState<TutorialApp | null>(null)
  const editor = pathname.startsWith('/activities/')

  // Sur téléphone, le menu se referme dès qu'on change de page.
  useEffect(() => setMenuOpen(false), [pathname])

  if (loading) return <PageLoader />
  if (!teacher) return <Navigate to="/login" replace />

  const openTutorial = (app: TutorialApp) => {
    setMenuOpen(false)
    setTutorial(app)
  }

  return (
    <div className={`teacher-shell ${editor ? 'is-editor' : ''} ${menuOpen ? 'menu-open' : ''}`}>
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
            <span className="teacher-account">
              <span className="teacher-avatar" aria-hidden="true">{initials(teacher.displayName)}</span>
              <span className="teacher-name">{teacher.displayName}</span>
            </span>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              {t("Déconnexion")}
            </button>
          </div>
        </div>
      </header>

      <div className="teacher-body">
        <aside id="teacher-sidebar" className="teacher-sidebar">
          <nav className="teacher-nav" aria-label={t("Navigation de l’espace animateur")}>
            <NavLink to="/dashboard">
              <span className="teacher-nav__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 20V10M12 20V4M18 20v-6" /></svg>
              </span>
              {t("Mes activités")}
            </NavLink>
            <NavLink to="/history">
              <span className="teacher-nav__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              </span>
              {t("Historique")}
            </NavLink>
          </nav>

          <div className="teacher-nav__group">
            <p className="teacher-nav__title">{t("Intégrations")}</p>
            <button type="button" className="teacher-nav__app" onClick={() => openTutorial('ppt')}>
              <span className="mt-app mt-app--ppt" aria-hidden="true">P</span> PowerPoint
            </button>
            <button type="button" className="teacher-nav__app" onClick={() => openTutorial('teams')}>
              <span className="mt-app mt-app--teams" aria-hidden="true">T</span> Microsoft Teams
            </button>
            <button type="button" className="teacher-nav__app" onClick={() => openTutorial('meet')}>
              <span className="mt-app mt-app--meet" aria-hidden="true">M</span> Google Meet
            </button>
          </div>
        </aside>
        <button type="button" className="teacher-sidebar-backdrop" aria-label={t("Fermer le menu")} tabIndex={-1} onClick={() => setMenuOpen(false)} />
        <main className="container teacher-main">
          <Outlet />
        </main>
      </div>
      <MicrosoftTutorial open={tutorial !== null} initialApp={tutorial ?? 'ppt'} onClose={() => setTutorial(null)} />
    </div>
  )
}
