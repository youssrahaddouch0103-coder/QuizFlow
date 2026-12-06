import { Link } from 'react-router-dom'
import { Logo } from '../../components/ui'
import '../../pages/embed/Embed.css'
import { t } from '../../lib/i18n'

export default function TeamsInformationPage({ type }: { type: 'privacy' | 'terms' }) {
  const privacy = type === 'privacy'
  return (
    <main className="embed">
      <article className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        <h1 className="embed-title">{privacy ? t("Confidentialité du test Teams") : t("Conditions du test Teams")}</h1>
        {privacy ? (
          <p>{t("QuizFlow utilise l’adresse e-mail de l’animateur pour sa connexion. Les pseudos, réponses et scores sont traités par le serveur QuizFlow de test. Utilisez des comptes et contenus de démonstration.")}</p>
        ) : (
          <p>{t("Ce complément sert aux essais autorisés. L’organisateur choisit les activités, invite les participants et décide quand montrer les réponses. Utilisez des activités de démonstration pour les essais.")}</p>
        )}
        <p className="muted small">{t("Informations pour le déploiement de test.")}</p>
        <Link className="btn btn-outline" to="/">{t("Accueil QuizFlow")}</Link>
      </article>
    </main>
  )
}
