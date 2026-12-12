import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../../lib/i18n'
import './Ways.css'

/**
 * Les trois types d'activité, chacun avec un petit écran qui « joue » l'activité en boucle.
 * Les boucles ne tournent que lorsque la section est visible ; sans animations,
 * chaque écran montre directement son état final.
 */

function QuizScreen() {
  const answers = ['Rabat', 'Fès', 'Tanger', 'Agadir']
  const board: [string, number][] = [
    [t('Vous'), 400],
    ['Salma', 350],
    ['Amine', 300],
  ]
  return (
    <div className="way-screen way-quiz" aria-hidden="true">
      <div className="way-quiz__head">
        <strong>{t('Capitale du Maroc ?')}</strong>
        <svg className="way-timer" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15" />
          <circle className="way-timer__left" cx="18" cy="18" r="15" />
        </svg>
      </div>
      <div className="way-quiz__answers">
        {answers.map((a, i) => (
          <span key={a} className={i === 0 ? 'is-right' : 'is-other'} style={{ background: `var(--c${i})` }}>
            {a}
            {i === 0 && <b>✓</b>}
          </span>
        ))}
        <em className="way-quiz__points">+100</em>
      </div>
      <ol className="way-quiz__board">
        {board.map(([name, score], i) => (
          <li key={name} className={`r${i}`}>
            <i>{i + 1}</i>
            {name}
            <b>{score}</b>
          </li>
        ))}
      </ol>
    </div>
  )
}

function PollScreen() {
  const words: [string, number, number][] = [
    ['clair', 1.5, 1],
    ['concret', 1.15, 0],
    ['rythmé', 0.95, 3],
    ['utile', 1.3, 2],
    ['long', 0.8, 5],
  ]
  return (
    <div className="way-screen way-poll" aria-hidden="true">
      <strong>{t('Le cours était…')}</strong>
      <div className="way-poll__cloud">
        {words.map(([w, size, c], i) => (
          <span key={w} style={{ fontSize: `${size}em`, color: `var(--c${c})`, animationDelay: `${i * 0.35}s` }}>
            {t(w)}
          </span>
        ))}
      </div>
      <div className="way-poll__bars">
        {[0, 1, 2].map((i) => (
          <span key={i}>
            <em style={{ background: `var(--c${i})` }}>{'ABC'[i]}</em>
            <i className={`b${i}`} style={{ background: `var(--c${i})` }} />
          </span>
        ))}
      </div>
      <div className="way-poll__foot">
        <span className="way-poll__stars">★★★★<s>★</s></span>
        <small>🔒 {t('anonyme')}</small>
      </div>
    </div>
  )
}

function IdeasScreen() {
  const notes: [string, string][] = [
    ['Plus d’exemples', 'n0'],
    ['Cas pratiques', 'n1'],
    ['Travail en groupe', 'n2'],
    ['Exemples réels', 'n3'],
  ]
  return (
    <div className="way-screen way-ideas" aria-hidden="true">
      {notes.map(([text, cls]) => (
        <span key={cls} className={`way-note ${cls}`}>
          {t(text)}
        </span>
      ))}
      <div className="way-ideas__card">
        <small>✨ {t('Synthèse IA')}</small>
        <strong>{t('Des exemples concrets')}</strong>
        <b>▲ 12</b>
      </div>
    </div>
  )
}

interface Way {
  key: string
  number: string
  title: string
  line: string
  tags: string[]
  cta: string
  to: string
  screen: () => ReactNode
}

export default function Ways({ teacher }: { teacher: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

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

  const target = (path: string) => (teacher ? path : '/register')
  const ways: Way[] = [
    {
      key: 'quiz',
      number: '01',
      title: 'Quiz',
      line: 'Le public répond contre la montre, le podium se joue en direct.',
      tags: ['⏱ Chrono', '🏆 Podium', '✍️ Corrigé par l’IA'],
      cta: 'Créer un quiz',
      to: target('/activities/new?type=QUIZ'),
      screen: () => <QuizScreen />,
    },
    {
      key: 'poll',
      number: '02',
      title: 'Sondages',
      line: 'Avis, notes, nuages de mots : sans bonne ni mauvaise réponse.',
      tags: ['☁️ Nuage de mots', '⭐ Note', '🙋 Questions du public'],
      cta: 'Créer un sondage',
      to: target('/activities/new?type=SONDAGE'),
      screen: () => <PollScreen />,
    },
    {
      key: 'ideas',
      number: '03',
      title: 'Brainstorming',
      line: 'Chacun propose, l’IA regroupe, tout le monde vote.',
      tags: ['💡 Idées', '✨ Synthèse IA', '▲ Votes'],
      cta: 'Lancer un brainstorming',
      to: target('/activities/new?type=SONDAGE&preset=brainstorming'),
      screen: () => <IdeasScreen />,
    },
  ]

  return (
    <div ref={root} className={`ways ${visible ? 'is-visible' : ''}`}>
      {ways.map((w) => (
        <Link key={w.key} to={w.to} className={`way way--${w.key}`}>
          <div className="way__stage">{w.screen()}</div>
          <div className="way__body">
            <span className="way__number">{w.number}</span>
            <h3>{t(w.title)}</h3>
            <p>{t(w.line)}</p>
            <ul className="way__tags">
              {w.tags.map((tag) => (
                <li key={tag}>{t(tag)}</li>
              ))}
            </ul>
            <span className="way__cta">
              {t(w.cta)} <i aria-hidden="true">→</i>
            </span>
          </div>
        </Link>
      ))}
    </div>
  )
}
