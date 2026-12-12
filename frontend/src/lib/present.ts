/** Ouverture du panneau « Présenter dans PowerPoint / Teams / Meet » depuis n'importe quelle page enseignant. */
export type PresentApp = 'ppt' | 'teams' | 'meet'
export type PresentRequest = { app: PresentApp; activityId?: string }

export const PRESENT_EVENT = 'qf:present'

export function requestPresent(detail: PresentRequest) {
  window.dispatchEvent(new CustomEvent<PresentRequest>(PRESENT_EVENT, { detail }))
}
