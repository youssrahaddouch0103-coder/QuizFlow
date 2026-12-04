import type { IntegrationAdapter, IntegrationContext } from '../IntegrationAdapter'
import { meetStageUrl } from './meetRoutes'

const SDK_URL = 'https://www.gstatic.com/meetjs/addons/1.1.0/meet.addons.js'
const setupError = 'Le numéro du projet Google Cloud de QuizFlow doit être configuré.'
const panelRequired = 'Ouvrez QuizFlow depuis le panneau Activités de Google Meet.'

// Sous-ensemble des interfaces publiques du SDK Web Google Meet 1.1.0.
interface MeetSidePanelClient {
  startActivity(state: { mainStageUrl: string }): Promise<void>
}

interface MeetSdk {
  getFrameType(): 'SIDE_PANEL' | 'MAIN_STAGE'
  createAddonSession(options: { cloudProjectNumber: string }): Promise<{
    createSidePanelClient(): Promise<MeetSidePanelClient>
    createMainStageClient(): Promise<unknown>
  }>
}

let sdkPromise: Promise<MeetSdk> | undefined

export function loadMeetSdk(): Promise<MeetSdk> {
  const host = window as Window & { meet?: { addon: MeetSdk } }
  if (host.meet?.addon) return Promise.resolve(host.meet.addon)
  if (!sdkPromise) {
    sdkPromise = new Promise<MeetSdk>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SDK_URL
      script.async = true
      script.referrerPolicy = 'no-referrer'
      const timer = window.setTimeout(fail, 12000)
      function fail() {
        window.clearTimeout(timer)
        script.remove()
        reject(new Error('Le SDK Google Meet est indisponible. Réessayez dans la réunion.'))
      }
      script.onload = () => {
        if (!host.meet?.addon) return fail()
        window.clearTimeout(timer)
        resolve(host.meet.addon)
      }
      script.onerror = fail
      document.head.append(script)
    }).catch(error => {
      sdkPromise = undefined
      throw error
    })
  }
  return sdkPromise
}

type MeetRuntime = { context: IntegrationContext; sidePanel?: MeetSidePanelClient }

export function createMeetAdapter(
  cloudProjectNumber: string | undefined,
  load: () => Promise<MeetSdk> = loadMeetSdk,
  origin: () => string = () => window.location.origin,
): IntegrationAdapter {
  let initialization: Promise<MeetRuntime> | undefined

  function ready(): Promise<MeetRuntime> {
    if (!initialization) {
      initialization = (async () => {
        if (!cloudProjectNumber || !/^[1-9]\d{0,19}$/.test(cloudProjectNumber)) throw new Error(setupError)
        const sdk = await load()
        const frame = sdk.getFrameType()
        if (frame !== 'SIDE_PANEL' && frame !== 'MAIN_STAGE') {
          return { context: { surface: 'unsupported', meeting: false } } as MeetRuntime
        }
        const session = await sdk.createAddonSession({ cloudProjectNumber })
        if (frame === 'SIDE_PANEL') {
          const sidePanel = await session.createSidePanelClient()
          return { context: { surface: 'host', meeting: true }, sidePanel } as MeetRuntime
        }
        await session.createMainStageClient()
        return { context: { surface: 'participant', meeting: true } } as MeetRuntime
      })().catch(error => {
        initialization = undefined
        throw error
      })
    }
    return initialization
  }

  return {
    id: 'meet',
    async initialize() {
      return (await ready()).context
    },
    async getCapabilities() {
      return { shareToStage: !!(await ready()).sidePanel }
    },
    async authenticate(signIn) {
      if (!(await ready()).sidePanel) throw new Error(panelRequired)
      await signIn()
    },
    async shareSession({ code }) {
      const { sidePanel } = await ready()
      if (!sidePanel) throw new Error(panelRequired)
      const mainStageUrl = meetStageUrl(origin(), code)
      try {
        await sidePanel.startActivity({ mainStageUrl })
      } catch {
        throw new Error('Google Meet a refusé le partage. Vérifiez les droits dans cette réunion et réessayez.')
      }
    },
  }
}
