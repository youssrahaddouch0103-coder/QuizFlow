import { office } from './embed'
import { parseSlideLink, sameSlideLink, SLIDE_LINK_TAG, type SlideLink } from './slideLinks'
import { t } from './i18n'

type OfficeView = 'edit' | 'read' | 'unknown'
type ViewResult = { status: string; value?: unknown }
type OfficeEventHandler = () => void

interface CommonOffice {
  context: {
    requirements?: { isSetSupported(name: string, version: string): boolean }
    document: {
      getActiveViewAsync?: (callback: (result: ViewResult) => void) => void
      addHandlerAsync?: (event: string, handler: OfficeEventHandler, callback?: (result: ViewResult) => void) => void
      removeHandlerAsync?: (event: string, options: { handler: OfficeEventHandler }) => void
    }
  }
  EventType?: { ActiveViewChanged?: string; DocumentSelectionChanged?: string }
}

interface NativeTag {
  isNullObject: boolean
  value: string
  load(property: string): void
}

interface NativeSlide {
  id: string
  tags: {
    getItemOrNullObject(name: string): NativeTag
    add(name: string, value: string): void
  }
}

interface SlideCollection {
  items: NativeSlide[]
  load(properties: string): void
}

interface NativeContext {
  presentation: {
    slides: SlideCollection & { add(): void }
    getSelectedSlides(): SlideCollection
    setSelectedSlides(ids: string[]): void
  }
  sync(): Promise<void>
}

type NativePowerPoint = { run<T>(callback: (context: NativeContext) => Promise<T>): Promise<T> }

export type SelectedSlide = { id: string; link: SlideLink | null }

async function host() {
  return await office() as CommonOffice | null
}

export async function readOfficeView(): Promise<OfficeView> {
  const sdk = await host()
  const doc = sdk?.context.document
  if (!doc?.getActiveViewAsync) return 'unknown'
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve('unknown'), 3000)
    doc.getActiveViewAsync?.((result) => {
      window.clearTimeout(timer)
      const view = result.status === 'succeeded' ? result.value : null
      resolve(view === 'edit' || view === 'read' ? view : 'unknown')
    })
  })
}

export function observePowerPoint(refresh: () => void) {
  let stopped = false
  const dispose: (() => void)[] = []
  void host().then((sdk) => {
    if (!sdk || stopped) return
    const doc = sdk.context.document
    for (const event of [sdk.EventType?.DocumentSelectionChanged, sdk.EventType?.ActiveViewChanged]) {
      if (event && doc.addHandlerAsync) {
        doc.addHandlerAsync(event, refresh, (result) => {
          if (result.status !== 'succeeded') return
          const remove = () => doc.removeHandlerAsync?.(event, { handler: refresh })
          if (stopped) remove()
          else dispose.push(remove)
        })
      }
    }
  }).catch(() => undefined)
  return () => {
    stopped = true
    dispose.forEach((remove) => remove())
  }
}

async function selectionApi(): Promise<NativePowerPoint | null> {
  const sdk = await host()
  const runtime = (window as Window & { PowerPoint?: NativePowerPoint }).PowerPoint
  return sdk?.context.requirements?.isSetSupported('PowerPointApi', '1.5') && runtime ? runtime : null
}

export async function supportsSlideLinks(): Promise<boolean> {
  return (await selectionApi()) !== null
}

async function singleSelectedSlide(context: NativeContext) {
  const slides = context.presentation.getSelectedSlides()
  slides.load('items/id')
  await context.sync()
  return slides.items.length === 1 ? slides.items[0] : null
}

async function readTag(context: NativeContext, slide: NativeSlide) {
  const tag = slide.tags.getItemOrNullObject(SLIDE_LINK_TAG)
  tag.load('value')
  await context.sync()
  return tag.isNullObject ? null : parseSlideLink(tag.value)
}

export async function readSelectedSlide(): Promise<SelectedSlide | null> {
  const runtime = await selectionApi()
  if (!runtime) return null
  return runtime.run(async (context) => {
    const slide = await singleSelectedSlide(context)
    return slide ? { id: slide.id, link: await readTag(context, slide) } : null
  })
}

async function editingApi() {
  const runtime = await selectionApi()
  if (!runtime || await readOfficeView() !== 'edit') {
    throw new Error(t("Ouvrez la présentation en mode édition dans une version compatible de PowerPoint."))
  }
  return runtime
}

export async function writeSelectedSlideLink(expected: SelectedSlide, activityId: string): Promise<SlideLink> {
  const runtime = await editingApi()
  return runtime.run(async (context) => {
    const slide = await singleSelectedSlide(context)
    if (slide?.id !== expected.id || !sameSlideLink(await readTag(context, slide), expected.link)) {
      throw new Error(t("La diapositive ou sa liaison a changé. Vérifiez la sélection, puis réessayez."))
    }
    const current = await singleSelectedSlide(context)
    if (current?.id !== expected.id) throw new Error(t("Sélectionnez à nouveau la diapositive avant de continuer."))

    const link: SlideLink = { version: 1, slideId: current.id, activityId }
    current.tags.add(SLIDE_LINK_TAG, JSON.stringify(link))
    await context.sync()
    return link
  })
}

export async function createLinkedSlide(activityId: string): Promise<SlideLink> {
  const runtime = await editingApi()
  return runtime.run(async (context) => {
    const slides = context.presentation.slides
    slides.load('items/id')
    await context.sync()
    const previous = new Set(slides.items.map((slide) => slide.id))
    slides.add()
    slides.load('items/id')
    await context.sync()
    const added = slides.items.filter((slide) => !previous.has(slide.id))
    if (added.length !== 1) {
      throw new Error(t("Vérifiez les diapositives ajoutées et choisissez celle à associer depuis le panneau."))
    }
    const slide = added[0]
    const link: SlideLink = { version: 1, slideId: slide.id, activityId }
    slide.tags.add(SLIDE_LINK_TAG, JSON.stringify(link))
    await context.sync()
    try {
      context.presentation.setSelectedSlides([slide.id])
      await context.sync()
    } catch {
      // La liaison est déjà enregistrée sur la nouvelle diapositive en fin de présentation.
    }
    return link
  })
}
