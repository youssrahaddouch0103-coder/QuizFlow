export const TEAMS_STAGE_BASE = '/teams/stage'

export function isTeamsRoute(pathname: string): boolean {
  return /^\/teams(?:\/|$)/.test(pathname)
}

export function isTeamsStageRoute(pathname: string): boolean {
  return pathname === TEAMS_STAGE_BASE || pathname.startsWith(TEAMS_STAGE_BASE + '/')
}

export function teamsStageUrl(origin: string, code: string): string {
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('Code de session invalide.')
  return new URL(TEAMS_STAGE_BASE + '/join/' + code, origin).href
}

export function publicJoinUrl(configured: string, fallback: string, code: string): string {
  for (const candidate of [configured, fallback]) {
    try {
      const url = new URL(candidate)
      if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
        return new URL('/join/' + encodeURIComponent(code), url.origin).href
      }
    } catch {
      // Ignore a malformed deployment origin.
    }
  }
  throw new Error('Adresse de participation indisponible.')
}
