import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../../lib/i18n'
import AppLogo, { type AppId } from '../../components/AppLogo'
import './Integrations.css'

/** PowerPoint, Teams et Google Meet : chaque carte montre QuizFlow en train de tourner dans l'application. */

function Bars() {
  return (
    <div className="int-bars">
      {[62, 24, 14].map((v, i) => (
        <i key={i} style={{ ['--w' as string]: `${v}%`, background: `var(--c${i})` }} />
      ))}
    </div>
  )
}

function PowerPointScene() {
  return (
    <div className="int-scene int-ppt" aria-hidden="true">
      <div className="int-ppt__thumbs">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i === 2 ? 'is-on' : ''} />
        ))}
      </div>
      <div className="int-ppt__slide">
        <strong>{t('Quiz de fin de cours')}</strong>
        <div className="int-ppt__live">
          <Bars />
          <svg className="int-qr" viewBox="0 0 21 21" shapeRendering="crispEdges">
            <path fill="currentColor" d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2zM8 0h2v2H8zM11 1h2v3h-2zM8 3h2v2H8zM9 6h3v2H9zM8 9h2v3H8zM11 9h3v2h-3zM15 8h2v3h-2zM18 9h3v2h-3zM0 8h3v2H0zM4 9h3v2H4zM12 12h2v2h-2zM15 12h3v3h-3zM19 13h2v2h-2zM8 13h3v2H8zM9 16h3v2H9zM13 15h2v3h-2zM8 19h4v2H8zM16 17h2v4h-2zM19 17h2v2h-2zM13 19h2v2h-2z" />
          </svg>
        </div>
      </div>
    </div>
  )
}

function TeamsScene() {
  return (
    <div className="int-scene int-teams" aria-hidden="true">
      <div className="int-call">
        {['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'].map((c, i) => (
          <span key={i}>
            <i style={{ background: c }} />
          </span>
        ))}
      </div>
      <div className="int-panel">
        <small>QuizFlow</small>
        <Bars />
      </div>
    </div>
  )
}

function MeetScene() {
  return (
    <div className="int-scene int-meet" aria-hidden="true">
      <div className="int-meet__stage">
        <strong>{t('Votre avis compte')}</strong>
        <Bars />
      </div>
      <div className="int-meet__people">
        {['var(--c4)', 'var(--c1)', 'var(--c5)'].map((c, i) => (
          <span key={i}>
            <i style={{ background: c }} />
          </span>
        ))}
      </div>
    </div>
  )
}

type Media = { kind: 'video' | 'image'; src: string }

/**
 * Démonstration réelle de QuizFlow dans l'application, prise dans public/captures :
 * d'abord une vidéo <app>.mp4 (muette, en boucle, avec l'image <app>-poster.jpg), sinon une capture
 * <app>.jpg ou <app>.png. Si rien n'existe, la petite animation dessinée reste affichée.
 */
function Capture({ app, name, fallback, onReady }: { app: AppId; name: string; fallback: ReactNode; onReady: (media: Media) => void }) {
  const sources = [`/captures/${app}.mp4`, `/captures/${app}.jpg`, `/captures/${app}.png`]
  const [attempt, setAttempt] = useState(0)
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (attempt >= sources.length) return <>{fallback}</>
  const label = t('QuizFlow dans {app}', { app: name })
  const next = () => setAttempt((a) => a + 1)
  if (sources[attempt].endsWith('.mp4')) {
    return (
      <video
        className="int-capture"
        src={sources[attempt]}
        poster={`/captures/${app}-poster.jpg`}
        aria-label={label}
        muted
        loop
        playsInline
        autoPlay={!reduce}
        controls={reduce}
        preload="metadata"
        onLoadedData={() => onReady({ kind: 'video', src: sources[attempt] })}
        onError={next}
      />
    )
  }
  return <img className="int-capture" src={sources[attempt]} alt={label} loading="lazy" onLoad={() => onReady({ kind: 'image', src: sources[attempt] })} onError={next} />
}

const APPS: { id: AppId; name: string; kind: string; line: string; scene: () => ReactNode }[] = [
  { id: 'powerpoint', name: 'PowerPoint', kind: 'Complément', line: 'Le quiz vit dans vos diapositives.', scene: () => <PowerPointScene /> },
  { id: 'teams', name: 'Microsoft Teams', kind: 'Application de réunion', line: 'Vos participants répondent sans quitter l’appel.', scene: () => <TeamsScene /> },
  { id: 'meet', name: 'Google Meet', kind: 'Module complémentaire', line: 'L’activité s’affiche sur la scène, pour tous.', scene: () => <MeetScene /> },
]

/** La démonstration en grand, avec les commandes de lecture. */
function Lightbox({ media, name, onClose }: { media: Media; name: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="int-lightbox" role="dialog" aria-modal="true" aria-label={t('QuizFlow dans {app}', { app: name })} onClick={onClose}>
      <div className="int-lightbox__box" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="int-lightbox__close" onClick={onClose} aria-label={t('Fermer')}>
          ×
        </button>
        {media.kind === 'video' ? (
          <video src={media.src} controls autoPlay muted loop playsInline />
        ) : (
          <img src={media.src} alt={t('QuizFlow dans {app}', { app: name })} />
        )}
      </div>
    </div>
  )
}

export default function Integrations() {
  const [media, setMedia] = useState<Partial<Record<AppId, Media>>>({})
  const [open, setOpen] = useState<AppId | null>(null)
  const [visible, setVisible] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const opened = open ? media[open] : undefined
  const openedApp = APPS.find((a) => a.id === open)

  return (
    <>
      <div ref={root} className={`ints ${visible ? 'is-visible' : ''}`}>
        {APPS.map((app, i) => (
          <article key={app.id} className={`int int--${app.id}`} style={{ ['--i' as string]: i }}>
            <header className="int__head">
              <span className="int__logo">
                <AppLogo app={app.id} name={app.name} size={44} />
              </span>
              <div>
                <h3>{app.name}</h3>
                <small>{t(app.kind)}</small>
              </div>
            </header>
            <div className="int__stage">
              <Capture
                app={app.id}
                name={app.name}
                fallback={app.scene()}
                onReady={(m) => setMedia((prev) => (prev[app.id]?.src === m.src ? prev : { ...prev, [app.id]: m }))}
              />
            </div>
            <p>{t(app.line)}</p>
            {media[app.id] && (
              <button type="button" className="int__cta" onClick={() => setOpen(app.id)}>
                {media[app.id]!.kind === 'video' ? t('Voir la démo en grand') : t('Agrandir')} <i aria-hidden="true">→</i>
              </button>
            )}
          </article>
        ))}
      </div>
      {opened && openedApp && createPortal(<Lightbox media={opened} name={openedApp.name} onClose={() => setOpen(null)} />, document.body)}
    </>
  )
}
