import type { ReactNode } from 'react'
import { CornerTools } from '../../components/LanguageMenu'
import { t } from '../../lib/i18n'

export default function AuthPageLayout({ mode, children }: { mode: 'login' | 'register'; children: ReactNode }) {
  return (
    <main className="qf-auth">
      <CornerTools />
      <section className="qf-auth__card" aria-label={mode === 'login' ? t("Connexion") : t("Inscription")}>
        {children}
      </section>
    </main>
  )
}
