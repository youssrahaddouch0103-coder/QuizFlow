/**
 * QuizFlow ouvert dans une autre application Microsoft :
 *  - Teams (onglet de réunion)  -> SDK @microsoft/teams-js, chargé seulement dans Teams ;
 *  - PowerPoint (complément)    -> office.js, chargé seulement sur la page /office.
 */
import type * as TeamsSdk from '@microsoft/teams-js'

export type Host = 'teams' | 'office' | null

const KEY = 'qf-host'

export function currentHost(): Host {
  try {
    const v = sessionStorage.getItem(KEY)
    return v === 'teams' || v === 'office' ? v : null
  } catch {
    return null
  }
}

let teamsSdk: Promise<typeof TeamsSdk | null> | null = null

/** Initialise le SDK Teams (une seule fois). Renvoie null hors de Teams. */
export function teams(): Promise<typeof TeamsSdk | null> {
  if (!teamsSdk) {
    teamsSdk = import('@microsoft/teams-js')
      .then(async (sdk) => {
        await sdk.app.initialize()
        sdk.app.notifySuccess()
        return sdk
      })
      .catch(() => null)
  }
  return teamsSdk
}

/** Au démarrage : ?host=teams (dans les adresses du manifeste Teams) est retenu pour toute la visite. */
export function initHost() {
  const asked = new URLSearchParams(window.location.search).get('host')
  if (asked === 'teams' || asked === 'office') {
    try {
      sessionStorage.setItem(KEY, asked)
    } catch {
      /* stockage indisponible : tant pis, la page courante marche quand même */
    }
  }
  if (asked === 'teams' || currentHost() === 'teams') void teams()
}

// ---------- PowerPoint ----------

/** Le strict nécessaire de l'API office.js utilisé par QuizFlow. */
interface OfficeSettings {
  get(name: string): unknown
  set(name: string, value: unknown): void
  saveAsync(callback?: (result: { status: string }) => void): void
}
interface OfficeGlobal {
  onReady(): Promise<{ host: string | null; platform: string | null }>
  context: {
    document: { settings: OfficeSettings }
    ui?: { openBrowserWindow?: (url: string) => void }
  }
}

let officeSdk: Promise<OfficeGlobal | null> | null = null

export const hasPowerPointHostHint = /^PowerPoint(?:\$|$)/i.test(
  new URLSearchParams(window.location.search).get('_host_Info') ?? '',
)

/** Attend la connexion du SDK au document, si la page a chargé Office.js. */
export function office(): Promise<OfficeGlobal | null> {
  if (!officeSdk) {
    const runtime = window as Window & {
      Office?: OfficeGlobal
      quizflowHistory?: [History['pushState'], History['replaceState']]
    }
    if (runtime.quizflowHistory) {
      const [pushState, replaceState] = runtime.quizflowHistory
      history.pushState = pushState
      history.replaceState = replaceState
    }
    const sdk = runtime.Office
    if (!sdk) return Promise.resolve(null)

    officeSdk = new Promise((resolve) => {
      const timeout = window.setTimeout(() => resolve(null), 15000)
      const finish = (ready: OfficeGlobal | null) => {
        window.clearTimeout(timeout)
        resolve(ready)
      }
      void sdk.onReady()
        .then((info) => finish(info.host === 'PowerPoint' && sdk.context?.document?.settings ? sdk : null))
        .catch(() => finish(null))
    })
  }
  return officeSdk
}
