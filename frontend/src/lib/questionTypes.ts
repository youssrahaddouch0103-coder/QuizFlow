import type { ChoiceMode, QuestionKind } from '../api/types'
import { translated } from './i18n'

/** Un type proposé dans l'éditeur : le choix unique et le choix multiple sont deux options du type CHOIX. */
export interface TypeOption {
  value: string
  kind: QuestionKind
  mode: ChoiceMode
  label: string
}

export const TYPE_OPTIONS: TypeOption[] = translated([
  { value: 'CHOIX:UNIQUE', kind: 'CHOIX', mode: 'UNIQUE', label: 'Choix unique' },
  { value: 'CHOIX:MULTIPLE', kind: 'CHOIX', mode: 'MULTIPLE', label: 'Choix multiple' },
  { value: 'NUAGE', kind: 'NUAGE', mode: 'UNIQUE', label: 'Nuage de mots' },
  { value: 'TEXTE', kind: 'TEXTE', mode: 'UNIQUE', label: 'Texte libre' },
  { value: 'NOTE', kind: 'NOTE', mode: 'UNIQUE', label: 'Note de 1 à 5' },
  { value: 'CLASSEMENT', kind: 'CLASSEMENT', mode: 'UNIQUE', label: 'Classement' },
  { value: 'QR', kind: 'QR', mode: 'UNIQUE', label: 'Questions du public' },
  { value: 'IDEES', kind: 'IDEES', mode: 'UNIQUE', label: 'Idées' },
])

/** Réponse courte corrigée par l'IA : seulement dans un quiz. */
export const SHORT_ANSWER: TypeOption = translated({ value: 'COURTE', kind: 'COURTE', mode: 'UNIQUE', label: 'Réponse courte' })

/** Un quiz contient des questions notées : à choix, ou réponse courte. Les autres types sont réservés aux sondages. */
export const QUIZ_TYPES = [...TYPE_OPTIONS.filter((o) => o.kind === 'CHOIX'), SHORT_ANSWER]

export const typeValue = (kind: QuestionKind, mode: ChoiceMode) => (kind === 'CHOIX' ? `CHOIX:${mode}` : kind)
export const typeOption = (value: string) => [...TYPE_OPTIONS, SHORT_ANSWER].find((o) => o.value === value) ?? TYPE_OPTIONS[0]
