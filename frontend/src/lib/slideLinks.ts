export const SLIDE_LINK_TAG = 'QUIZFLOW_ACTIVITY_V1'
export const INSTANCE_LINK_SETTING = 'quizflowSlideLinkV1'

export type SlideActivity = { id: string; title: string }
export type SlideLink = { version: 1; slideId: string; activityId: string }
export type SavedSlideLink = SlideLink & { title: string }

export function parseSlideLink(value: unknown): SlideLink | null {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown
    } catch {
      return null
    }
  }

  if (!value || typeof value !== 'object') return null
  const link = value as Partial<SlideLink>
  if (link.version !== 1 || typeof link.slideId !== 'string' || !link.slideId.trim() ||
      typeof link.activityId !== 'string' || !link.activityId.trim()) return null

  return { version: 1, slideId: link.slideId, activityId: link.activityId }
}

export function parseSavedSlideLink(value: unknown): SavedSlideLink | null {
  const link = parseSlideLink(value)
  if (!link || !value || typeof value !== 'object') return null
  const { title } = value as Partial<SavedSlideLink>
  return { ...link, title: typeof title === 'string' && title.trim() ? title : 'Sans titre' }
}

export function sameSlideLink(a: SlideLink | null, b: SlideLink | null): boolean {
  if (!a || !b) return !a && !b
  return a.slideId === b.slideId && a.activityId === b.activityId
}

export function inspectSlideLink(slideId: string, tagged: SlideLink | null, saved: SavedSlideLink | null) {
  const proposed = tagged ?? saved
  if (!proposed) return { state: 'none' } as const
  if (proposed.slideId !== slideId) return { state: 'copied', activityId: proposed.activityId } as const
  if (sameSlideLink(proposed, saved)) return { state: 'confirmed', activityId: proposed.activityId } as const
  return { state: 'pending', activityId: proposed.activityId } as const
}
