import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, X } from 'lucide-react'
import { t } from '../../lib/i18n'
import AppLogo, { type AppId } from '../../components/AppLogo'
import './Integrations.css'

type Media = { kind: 'video' | 'image'; src: string; poster?: string }
type Integration = { id: AppId; name: string; line: string; caption: string; media: Media }

const APPS: Integration[] = [
  { id: 'powerpoint', name: 'PowerPoint', line: 'Le quiz vit dans vos diapositives.', caption: 'QuizFlow dans PowerPoint', media: { kind: 'video', src: '/captures/powerpoint.mp4', poster: '/captures/powerpoint-poster.jpg' } },
  { id: 'teams', name: 'Microsoft Teams', line: 'Préparez votre activité et l’invitation à la réunion.', caption: 'Préparation Teams dans QuizFlow', media: { kind: 'image', src: '/captures/teams-preparation.jpg' } },
  { id: 'meet', name: 'Google Meet', line: 'L’activité s’affiche sur la scène, pour tous.', caption: 'QuizFlow dans Google Meet', media: { kind: 'image', src: '/captures/meet.jpg' } },
]

function Demo({ app }: { app: Integration }) {
  const video = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = video.current
    if (!el) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const update = () => {
      if (visible && !media.matches && !document.hidden) void el.play().catch(() => {})
      else el.pause()
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update() })
    observer.observe(el)
    media.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => { observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); el.pause() }
  }, [])
  if (failed) return <p className="int__unavailable">{t('Aperçu indisponible pour le moment.')}</p>
  return app.media.kind === 'video'
    ? <video ref={video} className="int-capture" src={app.media.src} poster={app.media.poster} aria-label={t(app.caption)} muted loop playsInline preload="metadata" onError={() => setFailed(true)} />
    : <img className="int-capture" src={app.media.src} alt={t(app.caption)} width={800} height={500} loading="lazy" onError={() => setFailed(true)} />
}

function Lightbox({ app, onClose }: { app: Integration; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') {
        const nodes = dialog.current?.querySelectorAll<HTMLElement>('button, video[controls]')
        if (!nodes?.length) return
        if (e.shiftKey && document.activeElement === nodes[0]) { e.preventDefault(); nodes[nodes.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === nodes[nodes.length - 1]) { e.preventDefault(); nodes[0].focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; previous?.focus() }
  }, [onClose])
  return createPortal(
    <div className="int-lightbox" onClick={onClose}>
      <div ref={dialog} className="int-lightbox__box" role="dialog" aria-modal="true" aria-labelledby="integration-demo-title" onClick={e => e.stopPropagation()}>
        <header><h2 id="integration-demo-title">{t(app.caption)}</h2><button ref={close} type="button" onClick={onClose} aria-label={t('Fermer')}><X size={22} /></button></header>
        {app.media.kind === 'video' ? <video src={app.media.src} controls autoPlay muted loop playsInline /> : <img src={app.media.src} alt={t(app.caption)} />}
      </div>
    </div>, document.body,
  )
}

export default function Integrations() {
  const [open, setOpen] = useState<Integration | null>(null)
  return (
    <>
      <div className="ints">
        {APPS.map(app => (
          <article key={app.id} className={`int int--${app.id}`}>
            <header className="int__head">
              <AppLogo app={app.id} name={app.name} size={56} decorative />
              <h3>{app.name}</h3>
            </header>
            <button type="button" className="int__stage" onClick={() => setOpen(app)} aria-label={`${t('Agrandir')} — ${t(app.caption)}`}>
              <Demo app={app} />
              <span className="int__expand" aria-hidden="true"><ArrowUpRight size={18} /></span>
            </button>
            <p className="int__caption">{t(app.caption)}</p>
            <p className="int__description">{t(app.line)}</p>
          </article>
        ))}
      </div>
      {open && <Lightbox app={open} onClose={() => setOpen(null)} />}
    </>
  )
}
