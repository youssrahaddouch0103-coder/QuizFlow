import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import LanguageMenu from '../components/LanguageMenu'
import ThemeToggle from '../components/ThemeToggle'
import { Logo } from '../components/ui'
import { LETTERS } from '../lib/format'
import { uiText } from '../lib/uiText'
import './LandingPage.css'
import { t, translated } from '../lib/i18n'


const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/* ---------- Scène animée : écran projeté + téléphone ---------- */

/** Plusieurs questions d'exemple : la scène change à chaque visite et après chaque série de votes. */
const SCENES: { question: string; choices: string[]; weights: number[] }[] = translated([
  { question: 'Quel sujet souhaitez-vous découvrir ?', choices: ['Innovation', 'Communication', 'Organisation', 'Numérique'], weights: [0.62, 0.22, 0.1, 0.06] },
  { question: 'Quelle priorité devons-nous traiter ?', choices: ['Qualité', 'Délais', 'Budget', 'Satisfaction'], weights: [0.18, 0.58, 0.19, 0.05] },
  { question: 'Quelle activité préférez-vous ?', choices: ['Atelier', 'Débat', 'Démonstration', 'Rencontre'], weights: [0.12, 0.7, 0.1, 0.08] },
  { question: 'Comment évaluez-vous cette réunion ?', choices: ['Très utile', 'Utile', 'Peu utile', 'Sans avis'], weights: [0.3, 0.55, 0.1, 0.05] },
  { question: 'Quel métal conduit le mieux l’électricité ?', choices: ['Cuivre', 'Fer', 'Argent', 'Aluminium'], weights: [0.48, 0.07, 0.35, 0.1] },
  { question: 'En quelle année a eu lieu la Révolution française ?', choices: ['1689', '1789', '1815', '1848'], weights: [0.1, 0.72, 0.1, 0.08] },
])
const MAX_VOTES = 32
const seed = (weights: number[]) => weights.map((w) => Math.round(w * 8))

function pickChoice(weights: number[]) {
  let r = Math.random()
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return 0
}

function LiveScene() {
  const [sceneIndex, setSceneIndex] = useState(() => Math.floor(Math.random() * SCENES.length))
  const scene = SCENES[sceneIndex]
  const [votes, setVotes] = useState<number[]>(() => seed(scene.weights))
  const [tapped, setTapped] = useState<number | null>(null)
  const [pops, setPops] = useState<{ id: number; choice: number }[]>([])

  useEffect(() => {
    if (reduceMotion()) {
      setVotes(scene.weights.map((w) => Math.round(w * 24)))
      return
    }
    let id = 0
    const timer = window.setInterval(() => {
      const choice = pickChoice(scene.weights)
      id += 1
      const popId = id
      setTapped(choice)
      setPops((p) => [...p.slice(-3), { id: popId, choice }])
      setVotes((v) => v.map((n, i) => (i === choice ? n + 1 : n)))
      window.setTimeout(() => setTapped(null), 650)
      window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== popId)), 1300)
    }, 1100)
    return () => window.clearInterval(timer)
  }, [scene])

  const total = votes.reduce((a, b) => a + b, 0)

  // Une fois la série de votes terminée, on passe à une autre question.
  useEffect(() => {
    if (total < MAX_VOTES) return
    const t = window.setTimeout(() => {
      const next = (sceneIndex + 1 + Math.floor(Math.random() * (SCENES.length - 1))) % SCENES.length
      setVotes(seed(SCENES[next].weights))
      setSceneIndex(next)
    }, 1500)
    return () => window.clearTimeout(t)
  }, [total, sceneIndex])

  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-screen">
        <div className="scene-screen__top">
          <span className="scene-chip">{t('Question {n} / {total}', { n: sceneIndex + 1, total: SCENES.length })}</span>
          <span className="scene-live">
            <i /> {t("En direct")}
          </span>
        </div>
        <p className="scene-question">{scene.question}</p>
        <ul className="scene-bars">
          {scene.choices.map((label, i) => {
            const pct = total ? Math.round((100 * votes[i]) / total) : 0
            return (
              <li key={label}>
                <span className="scene-letter" style={{ background: `var(--c${i})` }}>
                  {LETTERS[i]}
                </span>
                <span className="scene-track">
                  <span className="scene-fill" style={{ width: `${pct}%`, background: `var(--c${i})` }} />
                  <span className="scene-label">{label}</span>
                </span>
                <span className="scene-pct">{pct}%</span>
              </li>
            )
          })}
        </ul>
        <div className="scene-screen__foot">
          <span>
            <strong>{total}</strong> {t("réponses")}
          </span>
          <span className="scene-qr">
            <svg viewBox="0 0 21 21" shapeRendering="crispEdges">
              <path
                fill="currentColor"
                d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2zM8 0h2v2H8zM11 1h2v3h-2zM8 3h2v2H8zM9 6h3v2H9zM8 9h2v3H8zM11 9h3v2h-3zM15 8h2v3h-2zM18 9h3v2h-3zM0 8h3v2H0zM4 9h3v2H4zM12 12h2v2h-2zM15 12h3v3h-3zM19 13h2v2h-2zM8 13h3v2H8zM9 16h3v2H9zM13 15h2v3h-2zM8 19h4v2H8zM16 17h2v4h-2zM19 17h2v2h-2zM13 19h2v2h-2z"
              />
            </svg>
            {t("Code")}{' '}<b>AB12CD</b>
          </span>
        </div>
      </div>

      <div className="scene-phone">
        <div className="scene-phone__notch" />
        <span className="scene-phone__title">{t("Votre réponse")}</span>
        {scene.choices.map((label, i) => (
          <span key={label} className={`scene-answer ${tapped === i ? 'is-tapped' : ''}`} style={{ background: `var(--c${i})` }}>
            {LETTERS[i]} · {label}
          </span>
        ))}
        <span className={`scene-sent ${tapped !== null ? 'is-on' : ''}`}>{t("Réponse envoyée ✓")}</span>
      </div>

      <div className="scene-pops">
        {pops.map((p) => (
          <span key={p.id} className="scene-pop" style={{ background: `var(--c${p.choice})`, left: `${20 + p.choice * 18}%` }}>
            +1
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Illustrations (dessins simples, aux couleurs du thème) ---------- */

function QuizArt() {
  return (
    <svg viewBox="0 0 220 150" className="landing-art" aria-hidden="true">
      <ellipse cx="110" cy="80" rx="100" ry="64" fill="#e7f0db" />
      <rect x="58" y="22" width="112" height="104" rx="10" fill="#fff" stroke="#1b2a4a" strokeWidth="3" />
      <rect x="72" y="36" width="62" height="7" rx="3.5" fill="#2f5d9e" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(72 ${56 + i * 22})`}>
          <rect width="14" height="14" rx="3" fill={i === 0 ? '#b5d38a' : '#fff'} stroke="#1b2a4a" strokeWidth="2.5" />
          {i === 0 && <path d="M3 7l3 3 5-6" fill="none" stroke="#1b2a4a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="22" y="3" width={i === 0 ? 58 : 48 - i * 6} height="8" rx="4" fill={i === 0 ? '#5e7f2e' : '#c9d6e8'} />
        </g>
      ))}
      <circle cx="170" cy="118" r="20" fill="#b5d38a" stroke="#1b2a4a" strokeWidth="3" />
      <path d="M161 118l6 6 12-13" fill="none" stroke="#1b2a4a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PollArt() {
  return (
    <svg viewBox="0 0 220 150" className="landing-art" aria-hidden="true">
      <ellipse cx="110" cy="80" rx="100" ry="64" fill="#e7f0db" />
      <rect x="36" y="30" width="118" height="70" rx="12" fill="#fff" stroke="#1b2a4a" strokeWidth="3" />
      <path d="M58 100l-6 16 22-16" fill="#fff" stroke="#1b2a4a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="52" y="46" width="78" height="9" rx="4.5" fill="#1b2a4a" />
      <rect x="52" y="62" width="56" height="9" rx="4.5" fill="#5e7f2e" />
      <rect x="52" y="78" width="34" height="9" rx="4.5" fill="#2f5d9e" />
      <rect x="150" y="70" width="44" height="64" rx="9" fill="#1b2a4a" />
      <rect x="156" y="80" width="32" height="10" rx="3" fill="#b5d38a" />
      <rect x="156" y="95" width="32" height="10" rx="3" fill="#c9d6e8" />
      <rect x="156" y="110" width="32" height="10" rx="3" fill="#c9d6e8" />
    </svg>
  )
}

function BrainstormArt() {
  return (
    <svg viewBox="0 0 220 150" className="landing-art" aria-hidden="true">
      <ellipse cx="110" cy="80" rx="100" ry="64" fill="#e7f0db" />
      {/* idées du public */}
      <rect x="18" y="26" width="58" height="22" rx="11" fill="#fff" stroke="#1b2a4a" strokeWidth="2.5" />
      <rect x="28" y="34" width="38" height="6" rx="3" fill="#c9d6e8" />
      <rect x="22" y="62" width="50" height="22" rx="11" fill="#fff" stroke="#1b2a4a" strokeWidth="2.5" />
      <rect x="32" y="70" width="30" height="6" rx="3" fill="#c9d6e8" />
      <rect x="18" y="98" width="58" height="22" rx="11" fill="#fff" stroke="#1b2a4a" strokeWidth="2.5" />
      <rect x="28" y="106" width="38" height="6" rx="3" fill="#c9d6e8" />
      <path d="M78 37q22 0 30 30M74 73h30M78 109q22 0 30-30" fill="none" stroke="#5e7f2e" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 5" />
      {/* ampoule : la synthèse */}
      <path d="M140 30a26 26 0 0 0-15 47c3 2 4 6 4 9v4h22v-4c0-3 1-7 4-9a26 26 0 0 0-15-47z" fill="#b5d38a" stroke="#1b2a4a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="129" y="94" width="22" height="8" rx="3" fill="#fff" stroke="#1b2a4a" strokeWidth="2.5" />
      <rect x="132" y="104" width="16" height="7" rx="3" fill="#1b2a4a" />
      <path d="M132 60l6 6 10-12" fill="none" stroke="#1b2a4a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* vote */}
      <rect x="166" y="88" width="40" height="40" rx="9" fill="#1b2a4a" />
      <path d="M186 98l9 12h-18z" fill="#b5d38a" />
      <rect x="179" y="114" width="14" height="6" rx="3" fill="#c9d6e8" />
    </svg>
  )
}

/* ---------- Maquettes des trois étapes ---------- */

function MockEditor() {
  return (
    <div className="mock mock--editor" aria-hidden="true">
      <div className="mock__bar"><b>QuizFlow</b><span>{t("Les bons réflexes en réunion")}</span><i className="mock__btn">{uiText.actions.launchSession}</i></div>
      <div className="mock__body">
        <div className="mock__side">
          <i className="mock__btn mock__btn--light">{t("+ Ajouter une question")}</i>
          {[t("Quand annoncer l’objectif d’une réunion ?"), t("À quoi sert un ordre du jour ?"), t("Que noter avant de terminer ?")].map((t, i) => (
            <span key={t} className={i === 0 ? 'is-on' : ''}>{i + 1}. {t}</span>
          ))}
        </div>
        <div className="mock__main">
          <small>{t("Question 1 · Choix unique")}</small>
          <strong>{t("Quand annoncer l’objectif d’une réunion ?")}</strong>
          {[t("Au début"), t("À la fin"), t("Après la réunion")].map((t, i) => (
            <span key={t} className={`mock__choice ${i === 0 ? 'is-good' : ''}`}><em>{LETTERS[i]}</em>{t}{i === 0 && <b>✓</b>}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

function MockLobby() {
  return (
    <div className="mock mock--lobby" aria-hidden="true">
      <div className="mock__qr">
        <svg viewBox="0 0 21 21" shapeRendering="crispEdges">
          <path fill="currentColor" d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2zM8 0h2v2H8zM11 1h2v3h-2zM8 3h2v2H8zM9 6h3v2H9zM8 9h2v3H8zM11 9h3v2h-3zM15 8h2v3h-2zM18 9h3v2h-3zM0 8h3v2H0zM4 9h3v2H4zM12 12h2v2h-2zM15 12h3v3h-3zM19 13h2v2h-2zM8 13h3v2H8zM9 16h3v2H9zM13 15h2v3h-2zM8 19h4v2H8zM16 17h2v4h-2zM19 17h2v2h-2zM13 19h2v2h-2z" />
        </svg>
      </div>
      <div className="mock__lobby-text">
        <small>{t("Scannez le QR code ou entrez le code")}</small>
        <strong>K4P2ZQ</strong>
        <span>{t("24 participants")}</span>
        <div className="mock__chips">{[t("Salma"), t("Amine"), t("Hiba"), t("Omar"), t("Nour"), t("Yassine")].map((n) => <i key={n}>{n}</i>)}</div>
      </div>
    </div>
  )
}

function MockResults() {
  return (
    <div className="mock mock--results" aria-hidden="true">
      <strong>{t("Résultats d’un quiz compétitif")}</strong>
      <div className="mock__kpis">
        <span><b>24</b>{t("participants")}</span>
        <span><b>78 %</b>{t("de réussite")}</span>
      </div>
      <div className="mock__podium">
        {[[t("Salma"), 9, 1], [t("Amine"), 8, 2], [t("Hiba"), 8, 2]].map(([n, s, r]) => (
          <span key={n as string}><em>{r}</em>{n}<b>{s} {t("pts")}</b></span>
        ))}
      </div>
      <div className="mock__bars">
        {[71, 14, 11, 4].map((v, i) => (
          <span key={i}><em style={{ background: `var(--c${i})` }}>{LETTERS[i]}</em><i style={{ width: `${v}%`, background: `var(--c${i})` }} /><b>{v} %</b></span>
        ))}
      </div>
    </div>
  )
}

const STEPS: { title: string; text: string; icon: ReactNode; mock: ReactNode }[] = [
  {
    title: 'Préparer',
    text: 'Écrivez vos questions, ajoutez des images, ou laissez l’IA les proposer à partir d’un sujet, d’un texte ou d’un PDF.',
    icon: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
    mock: <MockEditor />,
  },
  {
    title: 'Inviter les participants',
    text: 'Un QR code, sans compte. Chacun participe dans sa langue : français, anglais ou arabe.',
    icon: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2" />,
    mock: <MockLobby />,
  },
  {
    title: 'Voir les résultats',
    text: 'En direct, puis classement, révision des erreurs et export Excel ou PDF.',
    icon: <path d="M4 18l5-6 4 3 7-9M15 6h5v5" />,
    mock: <MockResults />,
  },
]

export default function LandingPage() {
  const { teacher } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [replay, setReplay] = useState(0)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const join = (e: FormEvent) => {
    e.preventDefault()
    if (code.length === 6) navigate(`/join/${code}`)
  }

  const startLink = teacher ? '/dashboard' : '/register'

  return (
    <div className="landing">
      <header className={`landing-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="landing-wrap landing-nav__inner">
          <Link to="/" className="brand landing-brand">
            <Logo size={32} /> QuizFlow
          </Link>
          <nav className="landing-nav__links" aria-label={t("Sections")}>
            <a href="#facons">{t("Activités")}</a>
            <a href="#etapes">{t("Comment ça marche")}</a>
            <a href="#ia">{t("Assistant IA")}</a>
          </nav>
          <div className="landing-nav__actions">
            <LanguageMenu />
            <ThemeToggle />
            {teacher ? (
              <Link to="/dashboard" className="btn btn-primary">
                {t("Mon espace")}
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">
                  {t("Se connecter")}
                </Link>
                <Link to="/register" className="btn btn-primary landing-hide-sm">
                  {t("Créer un compte")}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-wrap landing-hero__inner">
            <form className="landing-join" onSubmit={join}>
              <label htmlFor="landing-code">{t("Rejoindre une session")}</label>
              <input
                id="landing-code"
                className="input"
                placeholder={t("Code à 6 caractères")}
                autoComplete="off"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
              <button className="btn btn-accent" disabled={code.length !== 6}>
                {t("Rejoindre")}
              </button>
              <Link to="/join" className="landing-join__scan">
                {t("Scanner un QR code")}
              </Link>
            </form>

            <h1>
              {t('Faites participer')} <span>{t('votre public.')}</span>
            </h1>
            <p className="landing-lead">{t("Quiz, sondages et brainstorming en direct. Votre public répond sur téléphone, dans sa langue ; l’IA vous aide à préparer et à analyser.")}</p>
            <Link to={startLink} className="btn btn-primary btn-lg">
              {teacher ? t("Mon espace") : t("Créer un compte")}
            </Link>
          </div>

          <div className="landing-wrap landing-demo">
            <div className="landing-demo__frame">
              <LiveScene key={replay} />
            </div>
            <div className="landing-demo__caption">
              <span>{t("Quiz et sondage en direct")}</span>
              <button type="button" className="landing-link-btn" onClick={() => setReplay((r) => r + 1)}>
                {t("Rejouer")}
              </button>
            </div>
          </div>
        </section>

        <section id="facons" className="landing-section landing-section--tint">
          <div className="landing-wrap">
            <h2>{t("Trois façons de faire participer")}</h2>
            <div className="landing-ways landing-ways--three">
              <Link to={teacher ? '/activities/new?type=QUIZ' : '/register'} className="landing-way">
                <div>
                  <h3>{t("Quiz")}</h3>
                  <p>{t("Scores et classement, réponses courtes corrigées par l’IA, révision des erreurs.")}</p>
                </div>
                <QuizArt />
              </Link>
              <Link to={teacher ? '/activities/new?type=SONDAGE' : '/register'} className="landing-way landing-way--poll">
                <div>
                  <h3>{t("Sondages")}</h3>
                  <p>{t("Choix, nuage de mots, note, classement et questions du public, sans notation.")}</p>
                </div>
                <PollArt />
              </Link>
              <Link to={teacher ? '/activities/new?type=SONDAGE&preset=brainstorming' : '/register'} className="landing-way">
                <div>
                  <h3>{t("Brainstorming")}</h3>
                  <p>{t("Le public propose des idées ; l’IA les regroupe, les résume et les soumet au vote.")}</p>
                </div>
                <BrainstormArt />
              </Link>
            </div>
          </div>
        </section>

        <section id="etapes" className="landing-section">
          <div className="landing-wrap">
            <h2 className="landing-h2-left">{t("De la première question aux résultats")}</h2>
            <div className="landing-steps">
              <div className="landing-steps__visual">
                {STEPS[step].mock}
                <div className="landing-steps__pager">
                  <button type="button" className="btn btn-outline" onClick={() => setStep((s) => (s + STEPS.length - 1) % STEPS.length)}>
                    {t("Précédent")}
                  </button>
                  <span>
                    {step + 1} / {STEPS.length}
                  </span>
                  <button type="button" className="btn btn-outline" onClick={() => setStep((s) => (s + 1) % STEPS.length)}>
                    {t("Suivant")}
                  </button>
                </div>
              </div>
              <div className="landing-accordion">
                {STEPS.map((s, i) => (
                  <div key={s.title} className={`landing-accordion__item ${i === step ? 'is-open' : ''}`}>
                    <button type="button" aria-expanded={i === step} onClick={() => setStep(i)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {s.icon}
                      </svg>
                      <span>{t(s.title)}</span>
                      <i aria-hidden="true">⌄</i>
                    </button>
                    {i === step && <p>{t(s.text)}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="ia" className="landing-section landing-ai">
          <div className="landing-wrap landing-ai__inner">
            <div>
              <h2>{t("L’IA à vos côtés")}</h2>
              <p>{t("Elle propose les questions, corrige les réponses courtes, explique les erreurs, synthétise les idées et traduit les échanges. Vous gardez toujours la main.")}</p>
            </div>
            <Link to={startLink} className="btn btn-accent btn-lg">
              {t("Essayer l’assistant →")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="small" to="/integrations/powerpoint">{t("QuizFlow dans PowerPoint, Teams et Google Meet")}</Link>
        <div className="landing-wrap landing-footer__inner">
          <span className="brand landing-brand">
            <Logo size={26} /> QuizFlow
          </span>
          <span>ENSAM Meknès · Youssra Haddouch &amp; Ikram Ech-Charqy</span>
        </div>
      </footer>
    </div>
  )
}
