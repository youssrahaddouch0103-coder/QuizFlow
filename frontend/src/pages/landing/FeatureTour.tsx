import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../../lib/i18n'
import AppLogo, { type AppId } from '../../components/AppLogo'
import './FeatureTour.css'

/**
 * Visite animée de la page d'accueil : chaque fonctionnalité est montrée par une petite scène
 * plutôt qu'expliquée par un texte. Les scènes défilent seules (pause au survol) ; avec
 * « réduire les animations », elles s'affichent directement dans leur état final.
 */

const DURATION = 7000
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Compteur qui monte de 0 à `to` après `delay` ms (valeur finale directe si les animations sont réduites). */
function useCountUp(to: number, delay: number, duration = 1200) {
  const [value, setValue] = useState(() => (reduceMotion() ? to : 0))
  useEffect(() => {
    if (reduceMotion()) return
    let frame = 0
    const start = performance.now() + delay
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration))
      setValue(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, delay, duration])
  return value
}

/* ---------- 1. L'IA prépare ---------- */

function SceneAi() {
  const questions = [t('Quel gaz les plantes rejettent-elles ?'), t('Où se déroule la photosynthèse ?'), t('De quoi la plante a-t-elle besoin ?')]
  return (
    <div className="ts ts-ai">
      <div className="ts-ai__prompt">
        <span className="ts-ai__label">{t('Sujet')}</span>
        <span className="ts-type">{t('La photosynthèse')}</span>
        <i className="ts-caret" />
        <span className="ts-ai__magic">✨ {t('Générer')}</span>
      </div>
      <div className="ts-ai__cards">
        {questions.map((q, i) => (
          <div key={q} className="ts-qcard" style={{ animationDelay: `${1.9 + i * 0.35}s` }}>
            <strong>{q}</strong>
            {[0, 1, 2].map((j) => (
              <span key={j} className={`ts-qcard__opt ${j === 0 ? 'is-good' : ''}`} style={{ width: `${70 - j * 14}%` }}>
                <em style={{ background: `var(--c${j})` }}>{'ABC'[j]}</em>
              </span>
            ))}
            {i === 0 && <b className="ts-qcard__added">{t('Ajoutée ✓')}</b>}
          </div>
        ))}
      </div>
      <div className="ts-ai__sources">
        <span>📝 {t('un sujet')}</span>
        <span>📄 {t('un texte')}</span>
        <span>📚 {t('un PDF')}</span>
      </div>
    </div>
  )
}

/* ---------- 2. Tout le monde rejoint ---------- */

function SceneJoin() {
  const count = useCountUp(24, 1400, 1800)
  const people: [string, string, string][] = [['Sara', 'FR', 'var(--c0)'], ['Liam', 'EN', 'var(--c1)'], ['ياسين', 'ع', 'var(--c2)'], ['Hiba', 'FR', 'var(--c3)'], ['Omar', 'ع', 'var(--c4)'], ['Emma', 'EN', 'var(--c5)']]
  return (
    <div className="ts ts-join">
      <div className="ts-join__qr">
        <svg viewBox="0 0 21 21" shapeRendering="crispEdges" aria-hidden="true">
          <path fill="currentColor" d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2zM8 0h2v2H8zM11 1h2v3h-2zM8 3h2v2H8zM9 6h3v2H9zM8 9h2v3H8zM11 9h3v2h-3zM15 8h2v3h-2zM18 9h3v2h-3zM0 8h3v2H0zM4 9h3v2H4zM12 12h2v2h-2zM15 12h3v3h-3zM19 13h2v2h-2zM8 13h3v2H8zM9 16h3v2H9zM13 15h2v3h-2zM8 19h4v2H8zM16 17h2v4h-2zM19 17h2v2h-2zM13 19h2v2h-2z" />
        </svg>
        <i className="ts-join__scan" />
        <strong>K7P2QX</strong>
      </div>
      <div className="ts-join__lobby">
        <div className="ts-join__count">
          <b>{count}</b> {t('participants')}
        </div>
        <div className="ts-join__people">
          {people.map(([name, lang, color], i) => (
            <span key={name} className="ts-person" style={{ animationDelay: `${0.9 + i * 0.32}s` }}>
              <i style={{ background: color }}>{name.slice(0, 1)}</i>
              {name}
              <small>{lang}</small>
            </span>
          ))}
        </div>
        <div className="ts-join__perks">
          <span>✓ {t('sans compte')}</span>
          <span>✓ {t('sans application')}</span>
          <span>✓ {t('dans sa langue')}</span>
        </div>
      </div>
    </div>
  )
}

/* ---------- 3. Huit façons de répondre ---------- */

const KINDS = ['Choix', 'Nuage de mots', 'Note', 'Classement', 'Réponse courte', 'Image', 'Questions du public', 'Idées']

function KindScreen({ kind }: { kind: number }) {
  switch (kind) {
    case 0:
      return (
        <div className="ts-k ts-k--choice">
          {['Rabat', 'Fès', 'Tanger'].map((c, i) => (
            <span key={c} className={i === 0 ? 'is-picked' : ''} style={{ background: `var(--c${i})` }}>{'ABC'[i]} · {c}</span>
          ))}
        </div>
      )
    case 1:
      return (
        <div className="ts-k ts-k--cloud">
          {[['énergie', 2.1, 0], ['soleil', 1.5, 1], ['eau', 1.2, 2], ['lumière', 1.7, 3], ['CO₂', 1, 4], ['vie', 0.9, 5]].map(([w, s, c], i) => (
            <span key={w as string} style={{ fontSize: `${s}em`, color: `var(--c${c})`, animationDelay: `${i * 0.12}s` }}>{w}</span>
          ))}
        </div>
      )
    case 2:
      return (
        <div className="ts-k ts-k--stars">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={i < 4 ? 'is-on' : ''} style={{ animationDelay: `${i * 0.12}s` }}>★</span>
          ))}
          <b>4,2 / 5</b>
        </div>
      )
    case 3:
      return (
        <div className="ts-k ts-k--rank">
          {[t('Atelier'), t('Débat'), t('Conférence')].map((c, i) => (
            <span key={c} className={`r${i}`}><em>{i + 1}</em>{c}</span>
          ))}
        </div>
      )
    case 4:
      return (
        <div className="ts-k ts-k--short">
          <span className="ts-k__input"><span className="ts-type ts-type--fast">{t('l’oxygène')}</span></span>
          <b>{t('Juste ✓')}</b>
          <small>{t('Corrigé par l’IA')}</small>
        </div>
      )
    case 5:
      return (
        <div className="ts-k ts-k--image">
          <svg viewBox="0 0 120 70" aria-hidden="true">
            <ellipse cx="60" cy="35" rx="52" ry="30" fill="#b5d38a" stroke="#1b2a4a" strokeWidth="2.5" />
            <circle cx="60" cy="35" r="11" fill="#7a5aa8" stroke="#1b2a4a" strokeWidth="2" />
            <ellipse cx="30" cy="24" rx="8" ry="4" fill="#f0a35a" />
            <ellipse cx="88" cy="46" rx="8" ry="4" fill="#f0a35a" />
          </svg>
          <span>{t('Où est le noyau ?')}</span>
        </div>
      )
    case 6:
      return (
        <div className="ts-k ts-k--qa">
          <span><b>▲ 9</b>{t('Un exemple concret ?')}</span>
          <span><b>▲ 4</b>{t('Ce sera à l’examen ?')}</span>
        </div>
      )
    default:
      return (
        <div className="ts-k ts-k--ideas">
          {['💡', '🌱', '🤝'].map((e, i) => (
            <span key={e} style={{ animationDelay: `${i * 0.15}s` }}>{e}</span>
          ))}
        </div>
      )
  }
}

function SceneTypes() {
  const [kind, setKind] = useState(0)
  useEffect(() => {
    if (reduceMotion()) return
    const timer = window.setInterval(() => setKind((k) => (k + 1) % KINDS.length), 850)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div className="ts ts-types">
      <div className="ts-phone">
        <div className="ts-phone__notch" />
        <div key={kind} className="ts-phone__screen">
          <KindScreen kind={kind} />
        </div>
      </div>
      <ul className="ts-types__list">
        {KINDS.map((k, i) => (
          <li key={k} className={i === kind ? 'is-on' : ''}>{t(k)}</li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- 4. Le brainstorming devient collectif ---------- */

const IDEAS: { text: string; x: number; y: number; merge: boolean }[] = [
  { text: 'Plus d’exemples', x: 12, y: 14, merge: true },
  { text: 'Travail en groupe', x: 62, y: 10, merge: false },
  { text: 'Cas pratiques', x: 70, y: 52, merge: true },
  { text: 'Moins de théorie', x: 8, y: 60, merge: false },
  { text: 'Exemples de l’industrie', x: 34, y: 78, merge: true },
]

function SceneIdeas() {
  const votes = useCountUp(12, 3600, 1400)
  return (
    <div className="ts ts-ideas">
      {IDEAS.map((idea, i) => (
        <span
          key={idea.text}
          className={`ts-bubble ${idea.merge ? 'is-merging' : ''}`}
          style={{ left: `${idea.x}%`, top: `${idea.y}%`, animationDelay: `${0.2 + i * 0.28}s, 2.5s` }}
        >
          {t(idea.text)}
        </span>
      ))}
      <div className="ts-proposal">
        <small>✨ {t('Synthèse de 3 idées')}</small>
        <strong>{t('Plus d’exemples concrets et de cas tirés de l’industrie')}</strong>
        <b>▲ {votes}</b>
      </div>
      <p className="ts-ideas__summary">
        <span className="ts-type ts-type--slow">{t('Le public veut du concret ; le travail en groupe revient souvent.')}</span>
      </p>
    </div>
  )
}

/* ---------- 5. Chacun dans sa langue ---------- */

function SceneLang() {
  const phones: { lang: string; dir: 'ltr' | 'rtl'; text: string; original?: boolean }[] = [
    { lang: 'FR', dir: 'ltr', text: 'Faire plus de travaux pratiques' },
    { lang: 'ع', dir: 'rtl', text: 'إجراء المزيد من الأعمال التطبيقية', original: true },
    { lang: 'EN', dir: 'ltr', text: 'Do more hands-on work' },
  ]
  return (
    <div className="ts ts-lang">
      <svg className="ts-lang__links" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="M50 20 C 35 20, 30 20, 17 20" />
        <path d="M50 20 C 65 20, 70 20, 83 20" />
      </svg>
      {phones.map((p, i) => (
        <div key={p.lang} className={`ts-lang__phone ${p.original ? 'is-original' : ''}`} style={{ animationDelay: `${i * 0.2}s` }}>
          <span className="ts-lang__badge">{p.lang}</span>
          <p dir={p.dir} style={{ animationDelay: p.original ? '0.4s' : '1.6s' }}>{p.text}</p>
          <small>{p.original ? t('écrit en arabe') : `🌐 ${t('traduit')}`}</small>
        </div>
      ))}
      <span className="ts-lang__globe" aria-hidden="true">🌐</span>
    </div>
  )
}

/* ---------- 6. Des résultats qui parlent ---------- */

function SceneResults() {
  const rate = useCountUp(78, 400, 1500)
  return (
    <div className="ts ts-results">
      <div className="ts-results__bars">
        {[64, 21, 10, 5].map((v, i) => (
          <span key={i}>
            <em style={{ background: `var(--c${i})` }}>{'ABCD'[i]}</em>
            <i style={{ ['--w' as string]: `${v}%`, background: `var(--c${i})`, animationDelay: `${0.2 + i * 0.15}s` }} />
          </span>
        ))}
        <b className="ts-results__rate">{rate} % {t('de réussite')}</b>
      </div>
      <div className="ts-podium">
        {[['Amine', 2, 70], ['Salma', 1, 100], ['Hiba', 3, 50]].map(([n, r, h]) => (
          <span key={n as string} className={`p${r}`} style={{ ['--h' as string]: `${h}%` }}>
            <small>{n}</small>
            <i>{r}</i>
          </span>
        ))}
      </div>
      <div className="ts-results__exports">
        <span className="ts-file ts-file--xls">XLSX</span>
        <span className="ts-file ts-file--pdf">PDF</span>
        <span className="ts-review">{t('Révision : 2 questions à revoir')}</span>
      </div>
    </div>
  )
}

/* ---------- 7. Là où vous présentez déjà ---------- */

function SceneApps() {
  const apps: [AppId, string, string][] = [['powerpoint', 'PowerPoint', '#c43e1c'], ['teams', 'Teams', '#5b5fc7'], ['meet', 'Google Meet', '#00832d']]
  return (
    <div className="ts ts-apps">
      {apps.map(([id, name, color], i) => (
        <div key={name} className="ts-win" style={{ animationDelay: `${0.2 + i * 0.5}s`, ['--app' as string]: color, ['--i' as string]: i }}>
          <div className="ts-win__bar">
            <span>
              <AppLogo app={id} name={name} size={16} />
            </span>
            {name}
          </div>
          <div className="ts-win__body">
            <small>QuizFlow</small>
            {[58, 26, 16].map((v, j) => (
              <i key={j} style={{ width: `${v}%`, background: `var(--c${j})`, animationDelay: `${0.7 + i * 0.5 + j * 0.1}s` }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- La visite ---------- */

interface Stop {
  id: string
  icon: string
  title: string
  line: string
  scene: () => ReactNode
}

const STOPS: Stop[] = [
  { id: 'ia', icon: '✨', title: 'L’IA prépare avec vous', line: 'Un sujet suffit : elle propose, vous choisissez.', scene: () => <SceneAi /> },
  { id: 'join', icon: '📱', title: 'Tout le monde rejoint', line: 'Un QR code, et c’est parti.', scene: () => <SceneJoin /> },
  { id: 'types', icon: '🎛️', title: 'Huit façons de répondre', line: 'Du quiz au nuage de mots, avec des images.', scene: () => <SceneTypes /> },
  { id: 'ideas', icon: '💡', title: 'Le brainstorming devient collectif', line: 'L’IA regroupe les idées, le public vote.', scene: () => <SceneIdeas /> },
  { id: 'lang', icon: '🌐', title: 'Chacun dans sa langue', line: 'Français, anglais, arabe : traduit en direct.', scene: () => <SceneLang /> },
  { id: 'results', icon: '📊', title: 'Des résultats qui parlent', line: 'Classement, révision des erreurs, Excel et PDF.', scene: () => <SceneResults /> },
  { id: 'apps', icon: '🧩', title: 'Là où vous présentez déjà', line: 'PowerPoint, Teams et Google Meet.', scene: () => <SceneApps /> },
]

export default function FeatureTour() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)

  // La visite ne démarre que lorsqu'elle est à l'écran (les animations commencent au bon moment).
  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (paused || !visible || reduceMotion()) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % STOPS.length), DURATION)
    return () => window.clearTimeout(timer)
  }, [index, paused, visible])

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
        {STOPS.map((s, i) => (
          <li key={s.id}>
            <button type="button" className={i === index ? 'is-on' : ''} aria-pressed={i === index} onClick={() => setIndex(i)}>
              <span className="tour__icon" aria-hidden="true">{s.icon}</span>
              <span className="tour__text">
                <strong>{t(s.title)}</strong>
                {i === index && <small>{t(s.line)}</small>}
              </span>
              {i === index && visible && !reduceMotion() && (
                <i key={`${index}-${paused}`} className="tour__progress" style={{ animationDuration: `${DURATION}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
              )}
            </button>
          </li>
        ))}
      </ol>
      <div className="tour__stage" aria-hidden="true">
        {visible && <div key={stop.id} className="tour__scene">{stop.scene()}</div>}
      </div>
    </div>
  )
}

/* ---------- Bandeau défilant ---------- */

const CHIPS: [string, string][] = [
  ['✨', 'Questions générées par l’IA'],
  ['📄', 'À partir d’un PDF'],
  ['🖼️', 'Images dans les questions'],
  ['☁️', 'Nuage de mots'],
  ['⭐', 'Notes'],
  ['↕️', 'Classement'],
  ['✍️', 'Réponses courtes corrigées'],
  ['🙋', 'Questions du public'],
  ['💡', 'Synthèse des idées'],
  ['🏆', 'Podium'],
  ['🔁', 'Révision des erreurs'],
  ['📱', 'QR code, sans compte'],
  ['🌐', 'Français · English · العربية'],
  ['📊', 'Export Excel'],
  ['🖨️', 'PDF'],
  ['🧩', 'PowerPoint · Teams · Meet'],
  ['🌙', 'Mode sombre'],
]

export function FeatureMarquee() {
  const row = (copy: boolean) =>
    CHIPS.map(([icon, label]) => (
      <span key={`${copy}-${label}`} className={copy ? 'is-copy' : undefined} aria-hidden={copy || undefined}>
        <b aria-hidden="true">{icon}</b>
        {t(label)}
      </span>
    ))
  return (
    <div className="feature-marquee">
      <div className="feature-marquee__track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  )
}
