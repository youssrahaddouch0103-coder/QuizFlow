import type { IntegrationAdapter, IntegrationContext } from '../IntegrationAdapter'
import { teamsStageUrl } from './teamsRoutes'

type Sdk = typeof import('@microsoft/teams-js')

const outsideMeeting = 'Ouvrez QuizFlow depuis le panneau d’une réunion Microsoft Teams.'
const denied = 'Teams n’autorise pas le partage de cette application pour votre rôle ou cette réunion.'

export function teamsContext(host: { name: string }, frame: string, meetingId?: string): IntegrationContext {
  if (host.name.toLowerCase() !== 'teams' && host.name.toLowerCase() !== 'teamsmodern') {
    return { surface: 'unsupported', meeting: false }
  }
  switch (frame) {
    case 'settings':
      return { surface: 'setup', meeting: !!meetingId }
    case 'sidePanel':
      return { surface: 'host', meeting: true }
    case 'meetingStage':
      return { surface: 'participant', meeting: true }
    default:
      return { surface: 'unsupported', meeting: false }
  }
}

export function createTeamsAdapter(
  load: () => Promise<Sdk> = () => import('@microsoft/teams-js'),
  origin: () => string = () => window.location.origin,
) {
  let initialized: Promise<{ sdk: Sdk; context: IntegrationContext }> | undefined

  function ready() {
    if (!initialized) {
      initialized = load().then(async sdk => {
        await sdk.app.initialize()
        const raw = await sdk.app.getContext()
        const context = teamsContext(raw.app.host, raw.page.frameContext, raw.meeting?.id)
        void sdk.app.notifySuccess().catch(() => undefined)
        return { sdk, context }
      }).catch(error => {
        initialized = undefined
        throw error
      })
    }
    return initialized
  }

  const adapter: IntegrationAdapter & { configureMeeting(onSaved: () => void): Promise<void> } = {
    id: 'teams',
    async initialize() {
      return (await ready()).context
    },
    async getCapabilities() {
      const { sdk, context } = await ready()
      if (context.surface !== 'host') return { shareToStage: false }
      const shareToStage = await new Promise<boolean>((resolve, reject) => {
        sdk.meeting.getAppContentStageSharingCapabilities((error, capabilities) => {
          if (error) reject(new Error('Teams n’a pas confirmé les droits de partage. Réessayez.'))
          else resolve(!!capabilities?.doesAppHaveSharePermission)
        })
      })
      return { shareToStage }
    },
    async authenticate(signIn) {
      if ((await ready()).context.surface !== 'host') throw new Error(outsideMeeting)
      await signIn()
    },
    async shareSession({ code }) {
      if (!(await adapter.getCapabilities()).shareToStage) throw new Error(denied)
      const { sdk } = await ready()
      const url = teamsStageUrl(origin(), code)
      await new Promise<void>((resolve, reject) => {
        sdk.meeting.shareAppContentToStage((error, shared) => {
          if (error || !shared) reject(new Error('Teams a refusé le partage. Vérifiez vos droits et réessayez.'))
          else resolve()
        }, url)
      })
    },
    async configureMeeting(onSaved) {
      const { sdk, context } = await ready()
      if (context.surface !== 'setup' || !sdk.pages.config.isSupported()) {
        throw new Error('Ajoutez QuizFlow depuis les applications de votre réunion Microsoft Teams.')
      }
      sdk.pages.config.registerOnSaveHandler(event => {
        const url = new URL('/teams', origin()).href
        void sdk.pages.config.setConfig({
          entityId: 'quizflow',
          contentUrl: url,
          websiteUrl: origin(),
          suggestedDisplayName: 'QuizFlow',
        }).then(() => {
          event.notifySuccess()
          onSaved()
        }).catch(() => event.notifyFailure('Teams n’a pas pu enregistrer QuizFlow. Réessayez.'))
      })
      sdk.pages.config.setValidityState(true)
    },
  }
  return adapter
}

export const teamsAdapter = createTeamsAdapter()
