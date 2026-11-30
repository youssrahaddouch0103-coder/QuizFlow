import { ApiError, errorMessage as originalErrorMessage } from '../api/client'

const genericError = 'L’action n’a pas abouti. Réessayez.'
const fields: Record<string, string> = {
  email: 'Email', password: 'Mot de passe', displayName: 'Nom affiché',
  pseudo: 'Pseudo', code: 'Code', title: 'Titre', description: 'Description',
  text: 'Texte', topic: 'Sujet', count: 'Nombre de questions', difficulty: 'Difficulté',
  language: 'Langue', type: 'Type d’activité', choiceMode: 'Type de réponse',
  label: 'Réponse proposée', value: 'Valeur', durationSeconds: 'Durée',
}

const messages: Record<string, string> = {
  INVALID_TOKEN: 'Rejoignez à nouveau la session pour continuer.',
  AI_BAD_RESPONSE: 'Aucune question n’a pu être générée. Réessayez.',
  BAD_REQUEST: 'La demande n’a pas pu être traitée. Réessayez.',
}

function fieldLabel(field: string): string {
  // Seul l’affichage est traduit ; les chemins de la réponse API restent intacts.
  const question = field.match(/^questions\[(\d+)\]/)
  const key = field.slice(field.lastIndexOf('.') + 1)
  const label = fields[key] ?? 'Champ à vérifier'
  return question ? 'Question ' + (Number(question[1]) + 1) + ' — ' + label : label
}

function validationMessage(message: string): string {
  if (/^must not be (blank|null|empty)$/i.test(message)) return 'Ce champ est obligatoire.'
  if (/^must be a well-formed email address$/i.test(message)) return 'Saisissez une adresse email valide.'
  const size = message.match(/^size must be between (\d+) and (\d+)$/i)
  if (size) return 'Entre ' + size[1] + ' et ' + size[2] + ' caractères.'
  return message
}

/** Présentation uniquement : aucun changement des appels, codes ou règles d’authentification. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return originalErrorMessage(error)
  if (error.details?.length) {
    return error.details.map(({ field, message }) => fieldLabel(field) + ' : ' + validationMessage(message)).join(' · ')
  }
  if (error.code === 'DOCUMENT_FAILED') return documentErrorMessage(error.message)
  if (messages[error.code]) return messages[error.code]
  if (/^HTTP_\d+$/.test(error.code) || /^Erreur \d+$/.test(error.message)) return genericError
  return originalErrorMessage(error)
}

export function documentErrorMessage(message?: string | null): string {
  if (message && /pas assez de texte|aucun texte|scanné|scan\b/i.test(message)) {
    return 'Ce PDF ne contient pas assez de texte lisible. Importez un PDF avec du texte sélectionnable.'
  }
  if (message && /mot de passe|chiffré|protégé/i.test(message)) {
    return 'Ce PDF est protégé. Importez une version sans mot de passe.'
  }
  if (message && /trop de pages|maximum.*pages|limite.*pages/i.test(message)) {
    return 'Ce PDF contient trop de pages. Importez un document plus court.'
  }
  return 'Impossible d’analyser ce PDF. Essayez un autre document.'
}
