export type IntegrationPlatform = 'web' | 'powerpoint' | 'teams' | 'meet' | 'zoom' | 'slides'

export type IntegrationSurface = 'setup' | 'host' | 'participant' | 'unsupported'

export interface IntegrationContext {
  surface: IntegrationSurface
  meeting: boolean
}

export interface IntegrationCapabilities {
  shareToStage: boolean
}

export interface PublicSessionLink {
  code: string
}

export interface IntegrationAdapter {
  readonly id: IntegrationPlatform
  initialize(): Promise<IntegrationContext>
  getCapabilities(): Promise<IntegrationCapabilities>
  authenticate(signIn: () => Promise<void>): Promise<void>
  shareSession(session: PublicSessionLink): Promise<void>
}
