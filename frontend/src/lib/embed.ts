/** Connexion à Office.js sur les routes du complément PowerPoint. */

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
