import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartColumn, FileSpreadsheet, Languages, Lightbulb, Presentation, QrCode, Sparkles, Timer, type LucideIcon } from 'lucide-react'
import { t } from '../../lib/i18n'
import './FeatureTour.css'

/**
 * Visite de la page d'accueil : chaque étape montre de vraies captures de QuizFlow
 * (écran de l'animateur et téléphone du participant). Les étapes défilent seules,
 * avec une pause au survol ; avec « réduire les animations », rien ne bouge.
 * Les captures sont dans public/tour/.
 */

const DURATION = 7000
const PHONE_STEP = 1700
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const src = (name: string) => `/tour/${name}.webp`

interface Phone {
  shot: string
  label?: string
}

interface Stop {
  id: string
  Icon: LucideIcon
  title: string
  line: string
  tags?: string[]
  cta?: { label: string; path: string }
  /** Capture de l'écran de l'animateur. */
  desk?: string
  /** Téléphones : affichés l'un après l'autre (ou côte à côte avec `trio`). */
  phones?: Phone[]
  trio?: boolean
}

const STOPS: Stop[] = [
  {
    id: 'ia', Icon: Sparkles, title: 'L’IA prépare avec vous', line: 'Un sujet, un texte ou un PDF suffit : elle propose les questions, vous choisissez.',
    desk: 'ai-editor',
  },
  {
    id: 'join', Icon: QrCode, title: 'Tout le monde rejoint', line: 'Un QR code ou un code à 6 caractères : sans compte ni application.',
    desk: 'join-lobby', phones: [{ shot: 'join-phone' }],
  },
  {
    id: 'quiz', Icon: Timer, title: 'Quiz', line: 'Le public répond contre la montre, le podium se joue en direct.',
    tags: ['Chrono', 'Podium', 'Réponses courtes corrigées par l’IA'], cta: { label: 'Créer un quiz', path: '/activities/new?type=QUIZ' },
    desk: 'quiz-live', phones: [{ shot: 'quiz-phone' }],
  },
  {
    id: 'polls', Icon: ChartColumn, title: 'Sondages', line: 'Avis, notes, nuages de mots : sans bonne ni mauvaise réponse.',
    tags: ['Nuage de mots', 'Note', 'Classement', 'Questions du public'], cta: { label: 'Créer un sondage', path: '/activities/new?type=SONDAGE' },
    desk: 'poll-cloud',
    phones: [
      { shot: 'poll-phone-cloud', label: 'Nuage de mots' },
      { shot: 'poll-phone-rating', label: 'Note' },
      { shot: 'poll-phone-rank', label: 'Classement' },
      { shot: 'poll-phone-qa', label: 'Questions du public' },
    ],
  },
  {
    id: 'ideas', Icon: Lightbulb, title: 'Brainstorming', line: 'Chacun propose, l’IA regroupe les idées proches, tout le monde vote.',
    tags: ['Idées', 'Synthèse par l’IA', 'Votes'], cta: { label: 'Lancer un brainstorming', path: '/activities/new?type=SONDAGE&preset=brainstorming' },
    desk: 'ideas-live', phones: [{ shot: 'ideas-phone' }],
  },
  {
    id: 'lang', Icon: Languages, title: 'Chacun dans sa langue', line: 'Français, anglais, arabe : chaque participant lit la session dans sa langue.',
    phones: [{ shot: 'ideas-phone', label: 'Français' }, { shot: 'lang-en', label: 'English' }, { shot: 'lang-ar', label: 'العربية' }], trio: true,
  },
  {
    id: 'results', Icon: FileSpreadsheet, title: 'Des résultats qui parlent', line: 'Statistiques par question, classement, export Excel et rapport PDF.',
    desk: 'results',
  },
  {
    id: 'apps', Icon: Presentation, title: 'Là où vous présentez déjà', line: 'PowerPoint, Teams et Google Meet : QuizFlow prépare tout.',
    desk: 'apps',
  },
]

/** Téléphones d'une étape : un seul écran à la fois, qui change toutes les PHONE_STEP ms. */
function PhoneStack({ phones, running }: { phones: Phone[]; running: boolean }) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (phones.length < 2 || !running || reduceMotion()) return
    const timer = window.setInterval(() => setCurrent((c) => (c + 1) % phones.length), PHONE_STEP)
    return () => window.clearInterval(timer)
  }, [phones.length, running])
  return (
    <div className="tour-phone">
      <div className="tour-phone__screen">
        {phones.map((p, i) => (
          <img key={p.shot} src={src(p.shot)} alt="" width={480} height={935} decoding="async" className={i === current ? 'is-on' : ''} />
        ))}
      </div>
      {phones[current].label && <span className="tour-phone__label">{t(phones[current].label!)}</span>}
    </div>
  )
}

function Scene({ stop, running }: { stop: Stop; running: boolean }) {
  if (stop.trio && stop.phones) {
    return (
      <div className="tour-scene tour-scene--trio">
        {stop.phones.map((p, i) => (
          <figure key={p.shot} className="tour-phone tour-phone--static" style={{ animationDelay: `${0.12 + i * 0.18}s` }}>
            <div className="tour-phone__screen">
              <img src={src(p.shot)} alt="" width={480} height={935} decoding="async" className="is-on" />
            </div>
            <figcaption className="tour-phone__label">{p.label}</figcaption>
          </figure>
        ))}
      </div>
    )
  }
  return (
    <div className={`tour-scene ${stop.phones ? 'tour-scene--with-phone' : ''}`}>
      {stop.desk && (
        <div className="tour-desk">
          <div className="tour-desk__bar" aria-hidden="true">
            <i />
            <i />
            <i />
            <span>quizflow</span>
          </div>
          <div className="tour-desk__screen">
            <img src={src(stop.desk)} alt="" width={1600} height={1000} decoding="async" style={{ animationDuration: `${DURATION + 1000}ms` }} />
          </div>
        </div>
      )}
      {stop.phones && <PhoneStack phones={stop.phones} running={running} />}
    </div>
  )
}

export default function FeatureTour({ teacher }: { teacher: boolean }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)

  // La visite ne démarre que lorsqu'elle est à l'écran.
  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (paused || !visible || reduceMotion()) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % STOPS.length), DURATION)
    return () => window.clearTimeout(timer)
  }, [index, paused, visible])

  // Les captures de l'étape suivante sont chargées à l'avance.
  useEffect(() => {
    if (!visible) return
    const next = STOPS[(index + 1) % STOPS.length]
    for (const name of [next.desk, ...(next.phones ?? []).map((p) => p.shot)]) {
      if (name) new Image().src = src(name)
    }
  }, [index, visible])

  // Sur téléphone, les étapes forment une bande défilante : l'étape en cours reste centrée.
  useEffect(() => {
    const el = list.current
    const button = el?.querySelectorAll('button')[index]
    if (!el || !button || el.scrollWidth <= el.clientWidth) return
    const a = el.getBoundingClientRect()
    const b = button.getBoundingClientRect()
    el.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2), behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [index])

  const stop = STOPS[index]
  const target = (path: string) => (teacher ? path : '/register')
  return (
    <div
      ref={root}
      className={`tour ${paused ? 'is-paused' : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <ol ref={list} className="tour__stops" aria-label={t('Fonctionnalités')}>
        {STOPS.map((s, i) => {
          const on = i === index
          return (
            <li key={s.id}>
              <button type="button" className={on ? 'is-on' : ''} aria-pressed={on} onClick={() => setIndex(i)}>
                <span className="tour__icon" aria-hidden="true">
                  <s.Icon size={18} />
                </span>
                <span className="tour__text">
                  <strong>{t(s.title)}</strong>
                  {on && <small>{t(s.line)}</small>}
                  {on && s.tags && (
                    <span className="tour__tags">
                      {s.tags.map((tag) => (
                        <em key={tag}>{t(tag)}</em>
                      ))}
                    </span>
                  )}
                </span>
                {on && visible && !reduceMotion() && (
                  <i key={`${index}-${paused}`} className="tour__progress" style={{ animationDuration: `${DURATION}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
                )}
              </button>
              {on && s.cta && (
                <Link to={target(s.cta.path)} className="tour__cta">
                  {t(s.cta.label)} <span aria-hidden="true">→</span>
                </Link>
              )}
            </li>
          )
        })}
      </ol>
      <div className="tour__stage" aria-hidden="true">
        {visible && <Scene key={stop.id} stop={stop} running={!paused} />}
      </div>
    </div>
  )
}
