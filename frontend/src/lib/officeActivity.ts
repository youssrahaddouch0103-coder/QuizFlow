import { office } from './embed'
import { readOfficeView, readSelectedSlide, writeSelectedSlideLink, type SelectedSlide } from './officePowerPoint'
import { INSTANCE_LINK_SETTING, inspectSlideLink, parseSavedSlideLink, type SlideActivity } from './slideLinks'
import { t } from './i18n'

export type { SlideActivity } from './slideLinks'

const LEGACY_SETTING = 'quizflowActivity'

export async function readContentSlide() {
  const sdk = await office()
  const view = await readOfficeView()
  const settings = sdk?.context.document.settings
  const saved = parseSavedSlideLink(settings?.get(INSTANCE_LINK_SETTING))
  const legacy = settings?.get(LEGACY_SETTING) as Partial<SlideActivity> | undefined
  const selected = view === 'edit' ? await readSelectedSlide().catch(() => null) : null
  const link = selected ? inspectSlideLink(selected.id, selected.link, saved) : null
  const proposal = link?.state === 'pending' || link?.state === 'copied' ? link : null

  return {
    sdk,
    view,
    selected,
    proposal,
    activity: proposal ? null : saved
      ? { id: saved.activityId, title: saved.title }
      : typeof legacy?.id === 'string' && legacy.id
        ? { id: legacy.id, title: typeof legacy.title === 'string' ? legacy.title : t("Sans titre") }
        : null,
  }
}

export async function readSlideActivity(): Promise<SlideActivity | null> {
  return (await readContentSlide()).activity
}

export async function saveSlideActivity(activity: SlideActivity, expectedSlide?: SelectedSlide | null): Promise<boolean> {
  const sdk = await office()
  if (!sdk) return false
  const view = await readOfficeView()
  if (view === 'read') return false
  const selected = expectedSlide === undefined && view === 'edit' ? await readSelectedSlide().catch(() => null) : expectedSlide
  const settings = sdk.context.document.settings

  if (selected) {
    const link = await writeSelectedSlideLink(selected, activity.id)
    settings.set(INSTANCE_LINK_SETTING, { ...link, title: activity.title })
  } else {
    if (parseSavedSlideLink(settings.get(INSTANCE_LINK_SETTING))) return false
    settings.set(LEGACY_SETTING, activity)
  }

  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => resolve(false), 5000)
    settings.saveAsync((result) => {
      window.clearTimeout(timeout)
      resolve(result.status.toLowerCase() === 'succeeded')
    })
  })
}
