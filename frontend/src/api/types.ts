// Types partagés avec le backend : ils reflètent exactement les DTO Java (voir docs/CONTRAT.md).

export type ActivityType = 'QUIZ' | 'SONDAGE'
export type ActivityStatus = 'BROUILLON' | 'PRETE' | 'ARCHIVEE'
export type ChoiceMode = 'UNIQUE' | 'MULTIPLE'
/** Type d'une question (voir ActivityEnums.QuestionKind côté Java). */
export type QuestionKind = 'CHOIX' | 'NUAGE' | 'TEXTE' | 'NOTE' | 'CLASSEMENT' | 'QR' | 'IDEES' | 'COURTE'
/** Correction d'une réponse courte. */
export type Verdict = 'JUSTE' | 'PARTIEL' | 'FAUX'
export type SessionState = 'EN_ATTENTE' | 'QUESTION_OUVERTE' | 'QUESTION_FERMEE' | 'TERMINEE' | 'ANNULEE'

export interface Teacher {
  id: number
  email: string
  displayName: string
}

/** Réglages du compte (GET /api/account). */
export interface AccountView extends Teacher {
  createdAt: string
  passwordSet: boolean
  googleLinked: boolean
  stats: { activities: number; sessions: number; participants: number }
}

export interface AuthResponse {
  token: string
  teacher: Teacher
}

// ---------- Activités ----------

export interface Choice {
  id?: string
  position?: number
  label: string
  correct: boolean
  /** Image facultative de la réponse (questions à choix). */
  imageId?: string | null
}

export interface Question {
  id?: string
  position?: number
  text: string
  kind?: QuestionKind
  choiceMode: ChoiceMode
  choices: Choice[]
  /** Réponse courte : réponse attendue (sert à la correction par l'IA). */
  expectedAnswer?: string | null
  /** Question notée : explication montrée aux étudiants dans la révision de fin de quiz. */
  explanation?: string | null
  /** Image facultative affichée sous l'énoncé. */
  imageId?: string | null
}

export interface Activity {
  id: string
  type: ActivityType
  title: string | null
  description: string | null
  status: ActivityStatus
  locked: boolean
  errors: string[]
  questions: Question[]
  questionCount: number
  createdAt: string
  updatedAt: string
}

export interface ActivityRequest {
  type: ActivityType
  title: string
  description: string
  questions: Question[]
}

// ---------- Sessions ----------

export interface ChoiceLive {
  id: string
  label: string
  imageId?: string | null
}

export interface QuestionLive {
  id: string
  index: number
  total: number
  text: string
  kind?: QuestionKind
  choiceMode: ChoiceMode
  choices: ChoiceLive[]
  /** Minuteur choisi par l'enseignant (absent = sans minuteur) */
  durationSeconds?: number
  /** Temps restant au moment de l'envoi par le serveur */
  remainingMs?: number
  imageId?: string | null
}

export interface ClosedInfo {
  questionId: string
  correctChoiceIds: string[]
  distribution: Record<string, number>
  answerCount: number
  /** Réponse courte d'un quiz : réponse attendue, révélée à la fermeture. */
  expectedAnswer?: string | null
}

/** Réponse courte : réponses regroupées avec leur verdict (null tant que la correction n'est pas faite). */
export interface GradedAnswer {
  text: string
  count: number
  verdict?: Verdict | null
}

export interface WordCount {
  text: string
  count: number
}

export interface RatingStats {
  average?: number | null
  /** Clés "1" à "5" */
  distribution: Record<string, number>
}

export interface RankItem {
  choiceId: string
  label: string
  averagePosition?: number | null
}

export interface ContributionView {
  id: string
  text: string
  votes: number
  done: boolean
  hidden: boolean
  /** Proposition de synthèse de l'IA : nombre d'idées regroupées. */
  sourceCount?: number | null
  /** Idée regroupée dans cette proposition (vue enseignant). */
  mergedInto?: string | null
}

export interface ContributionsUpdate {
  questionId: string
  contributions: ContributionView[]
  /** Résumé de la dernière synthèse des idées. */
  synthesis?: string | null
}

export interface LiveStats {
  questionId: string
  kind?: QuestionKind
  answerCount: number
  participantCount: number
  distribution: Record<string, number>
  words?: WordCount[] | null
  texts?: string[] | null
  rating?: RatingStats | null
  ranking?: RankItem[] | null
  contributions?: ContributionView[] | null
  graded?: GradedAnswer[] | null
  synthesis?: string | null
}

export interface SessionSummary {
  id: string
  code: string
  state: SessionState
  activityId: string
  activityTitle: string
  activityType: ActivityType
  questionCount: number
  participantCount: number
  createdAt: string
  endedAt?: string
}

export interface TeacherSessionView {
  id: string
  code: string
  state: SessionState
  activityId: string
  activityTitle: string
  activityType: ActivityType
  questionCount: number
  currentIndex?: number
  currentQuestion?: QuestionLive
  closed?: ClosedInfo
  stats?: LiveStats
  participantCount: number
  participants: string[]
  createdAt: string
  startedAt?: string
  endedAt?: string
}

export interface LeaderboardEntry {
  pseudo: string
  score: number
  rank: number
}

export interface ChoiceResult {
  id: string
  label: string
  correct: boolean
  count: number
  percent: number
  imageId?: string | null
}

export interface QuestionResult {
  id: string
  position: number
  text: string
  kind?: QuestionKind
  choiceMode?: ChoiceMode
  answerCount: number
  successRate?: number
  choices: ChoiceResult[]
  words?: WordCount[] | null
  texts?: string[] | null
  rating?: RatingStats | null
  ranking?: RankItem[] | null
  contributions?: ContributionView[] | null
  graded?: GradedAnswer[] | null
  expectedAnswer?: string | null
  imageId?: string | null
  synthesis?: string | null
}

export interface ResultsView {
  session: SessionSummary
  leaderboard: LeaderboardEntry[]
  questions: QuestionResult[]
}

// ---------- Étudiant ----------

export interface PublicSessionInfo {
  code: string
  title: string
  type: ActivityType
  state: SessionState
}

export interface JoinResponse {
  participantId: string
  pseudo: string
  token: string
}

export interface MyResult {
  score: number
  rank: number
  participantCount: number
  questionCount: number
}

export interface PlayerState {
  code: string
  title: string
  type: ActivityType
  state: SessionState
  pseudo: string
  question?: QuestionLive
  answered: boolean
  myChoiceIds: string[]
  closed?: ClosedInfo
  myAnswerCorrect?: boolean
  result?: MyResult
  myText?: string | null
  myValue?: number | null
  contributions?: ContributionView[] | null
  myVotes?: string[]
  myContributions?: string[]
  /** Réponse courte : verdict et commentaire de la correction (après la fermeture). */
  myVerdict?: Verdict | null
  myFeedback?: string | null
  /** Question « Idées » : résumé de la dernière synthèse de l'IA. */
  synthesis?: string | null
}

/** Révision de fin de quiz : une question notée. */
export type ReviewStatus = Verdict | 'SANS_REPONSE'
export interface ReviewItem {
  questionId: string
  position: number
  text: string
  kind?: QuestionKind
  myAnswer?: string | null
  correctAnswer?: string | null
  status: ReviewStatus
  feedback?: string | null
  explanation?: string | null
  imageId?: string | null
}

export interface ReviewView {
  title: string
  items: ReviewItem[]
}

// ---------- IA ----------

export interface AiGenerateRequest {
  /** Extrait de cours, ou simple sujet (moins de 200 caractères). */
  text: string
  type: ActivityType
  count: number
  language?: string
  difficulty?: string
  /** Brainstorming : questions ouvertes, sans choix. */
  open?: boolean
}

/** Origine d'une question générée depuis un PDF : pages et extrait du cours. */
export interface AiQuestionSource {
  documentId?: string
  documentName?: string
  pages: number[]
  excerpt?: string
  score?: number
}

export interface AiGeneratedQuestion {
  text: string
  choiceMode: ChoiceMode
  choices: { label: string; correct: boolean }[]
  explanation?: string
  source?: AiQuestionSource
}

export interface AiGenerateResponse {
  questions: AiGeneratedQuestion[]
  model: string
}

// ---------- Bibliothèque de documents (RAG) ----------

export type DocumentStatus = 'PROCESSING' | 'READY' | 'FAILED'

export interface CourseDocument {
  id: string
  filename: string
  title?: string
  sizeBytes: number
  pages: number
  chunks: number
  status: DocumentStatus
  /** 0 à 100 pendant l'analyse */
  progress?: number
  error?: string
  createdAt: string
}

export interface DocumentGenerateRequest {
  topic?: string
  type: ActivityType
  count: number
  language?: string
  difficulty?: string
  open?: boolean
}

// ---------- Temps réel ----------

export type LiveEventType =
  | 'QUESTION_OPENED'
  | 'QUESTION_CLOSED'
  | 'SESSION_ENDED'
  | 'SESSION_CANCELLED'
  | 'CONTRIBUTIONS'
  | 'ANSWERS_GRADED'
  | 'PARTICIPANT_JOINED'
  | 'ANSWER_STATS'
  | 'SESSION_RESULTS'

export interface LiveEvent<T = unknown> {
  type: LiveEventType
  payload: T
  at: string
}

export interface ParticipantJoinedPayload {
  pseudo: string
  participantCount: number
}

/** Public multilingue : la question en cours et les échanges traduits dans une langue. */
export interface TranslationView {
  /** null quand aucune question n'est en cours */
  questionId?: string | null
  lang: string
  text?: string | null
  /** id du choix → libellé traduit */
  choices: Record<string, string>
  /** id de la contribution → texte traduit */
  contributions: Record<string, string>
  /** texte libre d'origine → traduction (animateur) */
  texts: Record<string, string>
  synthesis?: string | null
}
