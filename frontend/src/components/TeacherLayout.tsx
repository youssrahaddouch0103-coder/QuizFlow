import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import LanguageMenu from './LanguageMenu'
import ThemeToggle from './ThemeToggle'
import { Logo, PageLoader } from './ui'
import './TeacherLayout.css'
import { t } from '../lib/i18n'

/** Gabarit des pages enseignant : vérifie la connexion et affiche la barre de navigation. */
export default function TeacherLayout() {
  const { teacher, loading, logout } = useAuth()
  if (loading) return <PageLoader />
  if (!teacher) return <Navigate to="/login" replace />

  return (
    <>
      <header className="app-header teacher-header">
        <div className="app-header-inner">
          <NavLink to="/dashboard" className="brand">
            <Logo /> QuizFlow
          </NavLink>
          <nav className="nav" aria-label={t("Navigation de l’espace animateur")}>
            <NavLink to="/dashboard">{t("Activités")}</NavLink>
            <NavLink to="/history">{t("Historique")}</NavLink>
          </nav>
          {/* Emplacement pour les actions d'une page (ex. éditeur : retour, Enregistrer, Lancer). */}
          <div id="header-actions" className="header-actions" />
          <div className="user-menu">
            <LanguageMenu />
            <ThemeToggle />
            <span className="muted">{teacher.displayName}</span>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              {t("Déconnexion")}
            </button>
          </div>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
