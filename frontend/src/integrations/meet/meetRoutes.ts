export const MEET_ROOT = '/meet'
export const MEET_PANEL_PATH = MEET_ROOT + '/panel'
export const MEET_STAGE_PATH = MEET_ROOT + '/stage'

export function isMeetRoute(pathname: string): boolean {
  return /^\/meet(?:\/|$)/.test(pathname)
}

export function isMeetSessionCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code)
}

export function meetStageUrl(origin: string, code: string): string {
  if (!isMeetSessionCode(code)) throw new Error('Code de session invalide.')
  const base = new URL(origin)
  if (base.protocol !== 'https:') throw new Error('Le partage dans Meet exige une adresse HTTPS.')
  return new URL(MEET_STAGE_PATH + '/join/' + code, base.origin).href
}

export function readMeetEntry(pathname: string) {
  if (pathname === MEET_PANEL_PATH || pathname === MEET_PANEL_PATH + '/') return { surface: 'host' as const }
  const prefix = MEET_STAGE_PATH + '/join/'
  const code = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : ''
  return isMeetSessionCode(code) ? { surface: 'participant' as const, code } : null
}
