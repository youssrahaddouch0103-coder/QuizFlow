import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, Pause, Play, ChartColumn, FileSpreadsheet, Languages, Lightbulb, Presentation, QrCode, Sparkles, Timer, type LucideIcon } from 'lucide-react'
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
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reduced, setReduced] = useState(reduceMotion)
  const [pageHidden, setPageHidden] = useState(document.hidden)
  const held = paused || hovered || focused || reduced || pageHidden

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => setReduced(media.matches)
    const visibility = () => setPageHidden(document.hidden)
    media.addEventListener('change', motion)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      media.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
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
    if (held || !visible) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % STOPS.length), DURATION)
    return () => window.clearTimeout(timer)
  }, [index, held, visible])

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
    <div ref={root} className={`tour ${held ? 'is-paused' : ''}`} onFocus={(e) => setFocused(e.target.matches(':focus-visible'))} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}>
      <div className="tour__navigation">
        <ol ref={list} className="tour__stops" aria-label={t('Fonctionnalités')}>
          {STOPS.map((s, i) => {
            const on = i === index
            return (
              <li key={s.id} className={on ? 'is-active' : ''}>
                <button
                  type="button"
                  id={`tour-step-${s.id}`}
                  className={on ? 'is-on' : ''}
                  aria-expanded={on}
                  aria-controls={`tour-detail-${s.id}`}
                  onClick={() => setIndex(i)}
                >
                  <span className="tour__number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <s.Icon size={19} strokeWidth={1.7} className="tour__icon" aria-hidden="true" />
                  <strong>{t(s.title)}</strong>
                  <ChevronRight size={17} className="tour__chevron" aria-hidden="true" />
                </button>
                <div id={`tour-detail-${s.id}`} className="tour__detail" hidden={!on}>
                  <p>{t(s.line)}</p>
                  {s.cta && (
                    <Link to={target(s.cta.path)} className="tour__cta">
                      {t(s.cta.label)} <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                  {on && visible && !reduced && (
                    <span className="tour__track" aria-hidden="true">
                      <i key={`${index}-${held}`} className="tour__progress" style={{ animationDuration: `${DURATION}ms`, animationPlayState: held ? 'paused' : 'running' }} />
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
        <div className="tour__controls" role="group" aria-label={t('Navigation de la visite')}>
          <button type="button" onClick={() => { setPaused(p => !p); setFocused(false) }} aria-label={t(paused ? 'Reprendre la visite' : 'Mettre la visite en pause')} aria-pressed={paused} disabled={reduced}>
            {paused || reduced ? <Play size={17} /> : <Pause size={17} />}
          </button>
          <button type="button" onClick={() => setIndex(i => (i + STOPS.length - 1) % STOPS.length)} aria-label={t('Étape précédente')}><ArrowLeft size={18} /></button>
          <span className="tour__count"><b>{String(index + 1).padStart(2, '0')}</b><span aria-hidden="true"> / </span>{String(STOPS.length).padStart(2, '0')}</span>
          <button type="button" onClick={() => setIndex(i => (i + 1) % STOPS.length)} aria-label={t('Étape suivante')}><ArrowRight size={18} /></button>
        </div>
      </div>
      <div className="tour__preview" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <div className="tour__caption"><span>{t('Aperçu de QuizFlow')}</span><span>{t(stop.title)}</span></div>
        <p className="tour__mobile-line">{t(stop.line)}</p>
        <div className="tour__stage" role="img" aria-label={`${t('Aperçu de QuizFlow')} : ${t(stop.title)}`}>
          {visible && <Scene key={stop.id} stop={stop} running={!held} />}
        </div>
        <p className="tour__footnote">{t('Les interfaces réelles, côté animateur et participant.')}</p>
      </div>
    </div>
  )
}
