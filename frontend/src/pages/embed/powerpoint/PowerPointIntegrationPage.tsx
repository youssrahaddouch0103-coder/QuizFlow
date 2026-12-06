import { Link } from 'react-router-dom'
import { Logo } from '../../../components/ui'
import './PowerPointPane.css'
import { t } from '../../../lib/i18n'

export default function PowerPointIntegrationPage() {
  return (
    <main className="pp">
      <header className="pp-header">
        <Link className="brand" to="/"><Logo size={32} /> QuizFlow</Link>
      </header>
      <h1>{t("QuizFlow dans PowerPoint")}</h1>
      <p>{t("Préparez vos activités depuis le ruban et insérez le cadre interactif dans votre présentation.")}</p>
      <section className="pp-section">
        <h2>{t("Installation pour les tests")}</h2>
        <p>{t("Munissez-vous des manifestes du panneau et du cadre QuizFlow fournis par votre équipe, générés pour l’adresse HTTPS du serveur QuizFlow.")}</p>
        <details open>
          <summary>{t("Windows")}</summary>
          <p>{t("Chargez les deux manifestes de test via le catalogue approuvé PowerPoint. Ouvrez une présentation, puis Accueil → QuizFlow.")}</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins">{t("Charger les manifestes sur Windows")}</a>
        </details>
        <details>
          <summary>{t("Mac")}</summary>
          <p>{t("Placez les deux manifestes dans le dossier de test PowerPoint indiqué par Microsoft et relancez PowerPoint.")}</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac">{t("Charger les manifestes sur Mac")}</a>
        </details>
        <details>
          <summary>{t("PowerPoint Web")}</summary>
          <p>{t("Utilisez Accueil → Compléments → Plus de paramètres → Charger mon complément si ce menu est autorisé par votre organisation.")}</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing">{t("Charger les manifestes sur le Web")}</a>
        </details>
      </section>
      <section className="pp-section">
        <h2>{t("Ajouter une activité à une diapositive")}</h2>
        <ol>
          <li>{t("Dans le panneau QuizFlow, connectez-vous et choisissez une activité prête.")}</li>
          <li>{t("Associez-la à la diapositive sélectionnée ou préparez une nouvelle diapositive.")}</li>
          <li>{t("Ajoutez le cadre QuizFlow depuis Compléments, confirmez la liaison et enregistrez la présentation.")}</li>
        </ol>
      </section>
    </main>
  )
}
