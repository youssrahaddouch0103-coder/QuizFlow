import { t } from '../../lib/i18n'
import './Help.css'

/** Section d'aide : les questions que se pose un nouveau visiteur, en accordéon. */
const QUESTIONS: [string, string, string][] = [
  ['📱', 'Comment rejoindre une session ?', 'Scannez le QR code affiché par l’animateur, ou entrez le code à 6 caractères en haut de cette page. Aucun compte n’est nécessaire.'],
  ['💻', 'Faut-il installer une application ?', 'Non. Tout se passe dans le navigateur, sur téléphone comme sur ordinateur.'],
  ['✨', 'Comment créer ma première activité ?', 'Créez un compte, puis cliquez sur « + Créer » : quiz, sondage ou brainstorming. L’IA peut proposer les questions à partir d’un sujet, d’un texte ou d’un PDF.'],
  ['🧩', 'Comment l’utiliser dans PowerPoint, Teams ou Meet ?', 'Ajoutez QuizFlow comme complément ou application, puis choisissez votre activité. Le bouton « Voir comment » de chaque outil vous montre les étapes.'],
  ['🔒', 'Les réponses sont-elles anonymes ?', 'Les sondages et les brainstormings sont anonymes. Dans un quiz, seul le pseudo choisi par le participant apparaît au classement.'],
  ['🌐', 'Dans quelles langues ?', 'Français, anglais et arabe. Chaque participant choisit sa langue, et les idées peuvent être traduites en direct.'],
]

export default function Help() {
  return (
    <div className="help">
      {QUESTIONS.map(([icon, question, answer], i) => (
        <details key={question} className="help__item" open={i === 0}>
          <summary>
            <span className="help__icon" aria-hidden="true">{icon}</span>
            <span className="help__q">{t(question)}</span>
            <i className="help__chevron" aria-hidden="true" />
          </summary>
          <p>{t(answer)}</p>
        </details>
      ))}
    </div>
  )
}
