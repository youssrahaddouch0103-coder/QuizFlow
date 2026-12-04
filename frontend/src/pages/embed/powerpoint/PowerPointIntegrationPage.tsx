import { Link } from 'react-router-dom'
import { Logo } from '../../../components/ui'
import './PowerPointPane.css'

export default function PowerPointIntegrationPage() {
  return (
    <main className="powerpoint-pane">
      <header className="powerpoint-pane__header">
        <Link className="brand" to="/"><Logo size={32} /> QuizFlow</Link>
      </header>
      <h1>QuizFlow dans PowerPoint</h1>
      <p>Préparez vos activités depuis le ruban et insérez le cadre interactif dans votre présentation.</p>
      <section className="powerpoint-pane__section">
        <h2>Installation pour les tests</h2>
        <p>Munissez-vous des manifestes du panneau et du cadre QuizFlow fournis par votre équipe, générés pour l’adresse HTTPS du serveur QuizFlow.</p>
        <details open>
          <summary>Windows</summary>
          <p>Chargez les deux manifestes de test via le catalogue approuvé PowerPoint. Ouvrez une présentation, puis Accueil → QuizFlow.</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins">Charger les manifestes sur Windows</a>
        </details>
        <details>
          <summary>Mac</summary>
          <p>Placez les deux manifestes dans le dossier de test PowerPoint indiqué par Microsoft et relancez PowerPoint.</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac">Charger les manifestes sur Mac</a>
        </details>
        <details>
          <summary>PowerPoint Web</summary>
          <p>Utilisez Accueil → Compléments → Plus de paramètres → Charger mon complément si ce menu est autorisé par votre organisation.</p>
          <a href="https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing">Charger les manifestes sur le Web</a>
        </details>
      </section>
      <section className="powerpoint-pane__section">
        <h2>Ajouter une activité à une diapositive</h2>
        <ol>
          <li>Dans le panneau QuizFlow, connectez-vous et choisissez une activité prête.</li>
          <li>Associez-la à la diapositive sélectionnée ou préparez une nouvelle diapositive.</li>
          <li>Ajoutez le cadre QuizFlow depuis Compléments, confirmez la liaison et enregistrez la présentation.</li>
        </ol>
      </section>
    </main>
  )
}
