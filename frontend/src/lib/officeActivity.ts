import { office } from './embed'

const SETTING = 'quizflowActivity'
export type SlideActivity = { id: string; title: string }

export async function readSlideActivity(): Promise<SlideActivity | null> {
  const sdk = await office()
  const saved = sdk?.context.document.settings.get(SETTING) as SlideActivity | undefined
  return saved?.id ? saved : null
}

export async function saveSlideActivity(activity: SlideActivity): Promise<boolean> {
  const sdk = await office()
  if (!sdk) return false
  const settings = sdk.context.document.settings
  settings.set(SETTING, activity)
  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => resolve(false), 5000)
    settings.saveAsync((result) => {
      window.clearTimeout(timeout)
      resolve(result.status.toLowerCase() === 'succeeded')
    })
  })
}
