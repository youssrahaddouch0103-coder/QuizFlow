import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Bot, GripHorizontal, X } from 'lucide-react'
import { t } from '../../lib/i18n'
import Help from './Help'

/**
 * Assistant d'aide de la page d'accueil : une bulle flottante ouvre une petite fenêtre
 * où l'on pose ses questions (réponses tirées du guide de QuizFlow).
 * La bulle se déplace partout sur l'écran (souris, doigt ou flèches du clavier) ;
 * la fenêtre s'ouvre du côté où il reste de la place. La position est retenue.
 */

const SIZE = 50
const MARGIN = 12
const GAP = 12
const PANEL_WIDTH = 350
const DRAG_THRESHOLD = 5
const STORAGE_KEY = 'qf-help-position'

type Point = { x: number; y: number }

const clamp = (p: Point): Point => ({
  x: Math.min(Math.max(MARGIN, p.x), window.innerWidth - SIZE - MARGIN),
  y: Math.min(Math.max(MARGIN, p.y), window.innerHeight - SIZE - MARGIN),
})

function savedPosition(): Point | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Point
    return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? clamp(p) : null
  } catch {
    return null
  }
}

function savePosition(p: Point) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
  } catch {
    /* stockage indisponible : la position n'est simplement pas retenue */
  }
}

/** Fenêtre placée à côté de la bulle : au-dessus ou en dessous, alignée à gauche ou à droite. */
function panelStyle(p: Point): CSSProperties {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(PANEL_WIDTH, vw - 2 * MARGIN)
  const above = p.y + SIZE / 2 > vh / 2
  const rightSide = p.x + SIZE / 2 > vw / 2
  const left = rightSide ? Math.max(MARGIN, p.x + SIZE - width) : Math.min(p.x, vw - width - MARGIN)
  const room = above ? p.y - GAP - MARGIN : vh - (p.y + SIZE + GAP) - MARGIN
  return {
    inset: 'auto',
    left,
    width,
    maxHeight: Math.max(220, Math.min(620, room)),
    ...(above ? { bottom: vh - p.y + GAP } : { top: p.y + SIZE + GAP }),
  }
}

export default function HelpAssistant({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = useRef<HTMLButtonElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  // null : position d'origine (en bas à droite, définie par le CSS).
  const [pos, setPos] = useState<Point | null>(() => (typeof window === 'undefined' ? null : savedPosition()))
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ id: number; start: Point; origin: Point; moved: boolean } | null>(null)
  const justDragged = useRef(false)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const button = launcher.current
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (previous?.isConnected) previous.focus()
      else button?.focus()
    }
  }, [open, onOpenChange])

  // La bulle reste visible quand la fenêtre du navigateur change de taille.
  useEffect(() => {
    const onResize = () => setPos((p) => (p ? clamp(p) : p))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const currentPosition = useCallback((): Point => {
    if (pos) return pos
    const r = launcher.current?.getBoundingClientRect()
    return r ? { x: r.left, y: r.top } : clamp({ x: window.innerWidth, y: window.innerHeight })
  }, [pos])

  const startDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('.help-float__close')) return
    drag.current = { id: e.pointerId, start: { x: e.clientX, y: e.clientY }, origin: currentPosition(), moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const moveDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.start.x
    const dy = e.clientY - d.start.y
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    if (!d.moved) {
      d.moved = true
      setDragging(true)
    }
    setPos(clamp({ x: d.origin.x + dx, y: d.origin.y + dy }))
  }

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.moved) {
      setDragging(false)
      // Seul un glisser de la bulle est suivi d'un clic à ignorer.
      if (e.currentTarget === launcher.current) justDragged.current = true
      setPos((p) => {
        if (p) savePosition(p)
        return p
      })
    }
  }

  // Un glisser ne doit pas ouvrir ou fermer la fenêtre.
  const toggle = () => {
    if (justDragged.current) {
      justDragged.current = false
      return
    }
    onOpenChange(!open)
  }

  // Au clavier : les flèches déplacent la bulle (Maj : plus vite), Début la remet à sa place.
  const onLauncherKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 60 : 20
    const moves: Record<string, Point> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } }
    if (e.key === 'Home') {
      e.preventDefault()
      setPos(null)
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        /* rien à oublier */
      }
      return
    }
    const m = moves[e.key]
    if (!m) return
    e.preventDefault()
    const next = clamp({ x: currentPosition().x + m.x, y: currentPosition().y + m.y })
    setPos(next)
    savePosition(next)
  }

  const dragHandlers = { onPointerDown: startDrag, onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag }

  return (
    <>
      {open && (
        <section
          id="aide"
          className={`help-float__panel ${dragging ? 'is-dragging' : ''}`}
          style={pos ? panelStyle(pos) : undefined}
          role="dialog"
          aria-labelledby="help-assistant-title"
          aria-describedby="help-assistant-description"
        >
          <header className="help-float__head help-float__handle" title={t('Glissez pour déplacer l’assistant')} {...dragHandlers}>
            <span className="help-float__identity" aria-hidden="true"><Bot size={24} strokeWidth={1.8} /></span>
            <div>
              <strong id="help-assistant-title">{t('Assistant QuizFlow')}</strong>
              <small id="help-assistant-description">{t('Réponses rapides et assistance.')}</small>
            </div>
            <GripHorizontal className="help-float__grip" size={18} aria-hidden="true" />
            <button ref={close} type="button" className="help-float__close" aria-label={t('Fermer')} onClick={() => onOpenChange(false)}>
              <X size={18} />
            </button>
          </header>
          <div className="help-float__body">
            <Help compact />
          </div>
        </section>
      )}
      <button
        ref={launcher}
        type="button"
        aria-controls="aide"
        aria-haspopup="dialog"
        className={`help-float__launcher ${open ? 'is-open' : ''} ${dragging ? 'is-dragging' : ''}`}
        style={pos ? { inset: 'auto', left: pos.x, top: pos.y } : undefined}
        aria-expanded={open}
        aria-label={open ? t('Fermer l’assistant') : t('Besoin d’aide ?')}
        aria-describedby="help-float-hint"
        title={t('Cliquez pour ouvrir, glissez pour déplacer')}
        onClick={toggle}
        onKeyDown={onLauncherKey}
        {...dragHandlers}
      >
        <Bot size={25} strokeWidth={1.8} />
      </button>
      <span id="help-float-hint" className="sr-only">{t('Les flèches du clavier déplacent la bulle ; Début la remet à sa place.')}</span>
    </>
  )
}
