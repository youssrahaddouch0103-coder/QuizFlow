import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CornerTools } from '../../components/LanguageMenu'
import { t } from '../../lib/i18n'

export default function AuthPageLayout({ mode, children }: { mode: 'login' | 'register'; children: ReactNode }) {
  // Dans PowerPoint ou Teams, la page d'accueil du site n'a pas de sens : pas de bouton de retour.
  const embedded = /^\/(office|teams|meet)(\/|$)/.test(useLocation().pathname)
  return (
    <main className="qf-auth">
      {!embedded && (
        <Link to="/" className="qf-auth__home">
          <span aria-hidden="true">←</span> {t("Accueil")}
        </Link>
      )}
      <CornerTools />
      <section className="qf-auth__card" aria-label={mode === 'login' ? t("Connexion") : t("Inscription")}>
        {children}
      </section>
    </main>
  )
}
