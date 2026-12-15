import { Compass, Hand, ListChecks, NotebookPen, Star, Zap, type LucideIcon } from 'lucide-react'
import type { ActivityType, Question } from '../api/types'
import { t } from './i18n'

/** Modèle d'activité prêt à l'emploi, écrit dans la langue choisie sur le site. */
export interface Template {
  id: string
  icon: LucideIcon
  title: string
  description: string
  questions: Question[]
}

const choices = (...labels: string[]) => labels.map((label) => ({ label, correct: false }))
const q = (text: string, kind: Question['kind'], extra: Partial<Question> = {}): Question => ({
  text,
  kind,
  choiceMode: 'UNIQUE',
  choices: [],
  ...extra,
})

/** Modèles proposés à la création d'un quiz ou d'un sondage. */
export function templates(type: ActivityType): Template[] {
  if (type === 'SONDAGE') {
    return [
      {
        id: 'decide', icon: ListChecks, title: t('Décider ensemble'),
        description: t('Recueillir les propositions, voter et confirmer un plan d’action dans les résultats.'),
        questions: [q(t('Quelles actions devons-nous prioriser ?'), 'IDEES')],
      },
      {
        id: 'icebreaker',
        icon: Hand,
        title: t('Brise-glace'),
        description: t('Pour démarrer la séance et faire participer tout le monde.'),
        questions: [
          q(t('En un mot, comment vous sentez-vous aujourd’hui ?'), 'NUAGE'),
          q(t('Où en êtes-vous avec ce cours ?'), 'CHOIX', {
            choices: choices(t('Je découvre'), t('J’ai quelques bases'), t('Je maîtrise déjà')),
          }),
          q(t('Qu’attendez-vous de cette séance ?'), 'IDEES'),
        ],
      },
      {
        id: 'understanding',
        icon: Compass,
        title: t('Vérifier la compréhension'),
        description: t('Savoir en direct ce qui est compris et ce qu’il faut réexpliquer.'),
        questions: [
          q(t('À quel point avez-vous compris cette partie ?'), 'NOTE'),
          q(t('Quel point voulez-vous revoir ?'), 'CHOIX', {
            choices: choices(t('Partie 1'), t('Partie 2'), t('Partie 3'), t('Tout est clair')),
          }),
          q(t('Posez vos questions'), 'QR'),
        ],
      },
      {
        id: 'feedback',
        icon: Star,
        title: t('Avis de fin de cours'),
        description: t('Recueillir l’avis des étudiants pour améliorer la prochaine séance.'),
        questions: [
          q(t('Comment avez-vous trouvé la séance ?'), 'NOTE'),
          q(t('Un mot pour résumer ce cours'), 'NUAGE'),
          q(t('Classez ce qui vous a le plus aidé'), 'CLASSEMENT', {
            choices: choices(t('Les explications'), t('Les exemples'), t('Les exercices'), t('Les quiz')),
          }),
          q(t('Que pourrait-on améliorer ?'), 'TEXTE'),
        ],
      },
    ]
  }
  return [
    {
      id: 'revision',
      icon: NotebookPen,
      title: t('Quiz de révision'),
      description: t('Une base à compléter : deux questions à choix et une réponse courte corrigée par l’IA.'),
      questions: [
        q('', 'CHOIX', { choices: [{ label: '', correct: false }, { label: '', correct: false }, { label: '', correct: false }] }),
        q('', 'CHOIX', { choices: [{ label: '', correct: false }, { label: '', correct: false }, { label: '', correct: false }] }),
        q('', 'COURTE', { expectedAnswer: '' }),
      ],
    },
    {
      id: 'truefalse',
      icon: ListChecks,
      title: t('Vrai ou faux'),
      description: t('Des affirmations rapides : il suffit d’écrire les phrases et de cocher la bonne réponse.'),
      questions: [1, 2, 3].map(() =>
        q('', 'CHOIX', { choices: [{ label: t('Vrai'), correct: false }, { label: t('Faux'), correct: false }] }),
      ),
    },
    {
      id: 'warmup',
      icon: Zap,
      title: t('Échauffement'),
      description: t('Trois questions rapides pour réactiver le cours précédent.'),
      questions: [
        q(t('Quelle notion avons-nous vue la dernière fois ?'), 'COURTE', { expectedAnswer: '' }),
        q('', 'CHOIX', { choices: [{ label: '', correct: false }, { label: '', correct: false }] }),
        q('', 'COURTE', { expectedAnswer: '' }),
      ],
    },
  ]
}
