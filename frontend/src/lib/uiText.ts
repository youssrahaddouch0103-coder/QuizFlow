import { translated } from './i18n'

/** Textes partagés de l’interface ; les types et les règles métier restent inchangés. */
export const uiText = translated({
  actions: {
    createQuiz: 'Créer un quiz',
    createPoll: 'Créer un sondage',
    createBrainstorm: 'Créer un brainstorming',
    launchSession: 'Lancer la session',
    sendAnswer: 'Envoyer ma réponse',
    viewResults: 'Voir les résultats',
  },
  activity: {
    quizHint: 'Quiz compétitif : scores et classement.',
    pollHint: 'Sondage : avis et idées, sans notation.',
    brainstormHint: 'Brainstorming : le public propose des idées, l’IA les regroupe et les résume.',
  },
  participant: {
    waitForNext: 'En attente de la prochaine question…',
    waitForEnd: 'En attente de la fin de la session…',
  },
} as const)
