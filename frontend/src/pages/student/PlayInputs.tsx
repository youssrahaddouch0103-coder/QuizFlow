import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { uiText } from '../../lib/uiText'
import { t } from '../../lib/i18n'
import type { ChoiceLive, ContributionView, QuestionKind } from '../../api/types'

/** Nuage de mots (un mot ou une courte expression) et texte libre. */
export function TextAnswer({ kind, disabled, sending, onSubmit }: {
  kind: QuestionKind
  disabled: boolean
  sending: boolean
  onSubmit: (text: string) => void
}) {
  const [text, setText] = useState('')
  const cloud = kind === 'NUAGE'
  const short = kind === 'COURTE'
  const ready = text.trim().length > 0
  return (
    <form
      className="stack"
      style={{ gap: 10 }}
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onSubmit(text.trim())
      }}
    >
      {short ? (
        <input className="input player-text-input" maxLength={200} placeholder={t('Votre réponse')} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} aria-label={t('Votre réponse')} autoComplete="off" />
      ) : cloud ? (
        <input className="input player-text-input" maxLength={40} placeholder={t("Votre mot")} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} aria-label={t("Votre mot")} />
      ) : (
        <textarea className="textarea player-text-input" maxLength={500} rows={4} placeholder={t("Votre réponse")} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} aria-label={t("Votre réponse")} />
      )}
      <button className="btn btn-accent btn-lg btn-block" disabled={!ready || disabled || sending}>
        {disabled ? t("Temps écoulé") : sending ? t("Envoi…") : uiText.actions.sendAnswer}
      </button>
    </form>
  )
}

/** Note de 1 à 5 étoiles. */
export function RatingAnswer({ disabled, sending, onSubmit }: { disabled: boolean; sending: boolean; onSubmit: (value: number) => void }) {
  const [value, setValue] = useState(0)
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="player-stars" role="radiogroup" aria-label={t("Votre note")}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            aria-label={`${v} sur 5`}
            className={`player-star ${v <= value ? 'on' : ''}`}
            disabled={disabled}
            onClick={() => setValue(v)}
          >
            ★
          </button>
        ))}
      </div>
      <button className="btn btn-accent btn-lg btn-block" disabled={value === 0 || disabled || sending} onClick={() => onSubmit(value)}>
        {disabled ? t("Temps écoulé") : sending ? t("Envoi…") : uiText.actions.sendAnswer}
      </button>
    </div>
  )
}

/** Classement : l'étudiant ordonne les éléments avec les flèches. */
export function RankingAnswer({ choices, disabled, sending, onSubmit }: {
  choices: ChoiceLive[]
  disabled: boolean
  sending: boolean
  onSubmit: (order: string[]) => void
}) {
  const [order, setOrder] = useState(() => choices.map((c) => c.id))
  const label = (id: string) => choices.find((c) => c.id === id)?.label ?? ''
  const move = (i: number, delta: number) =>
    setOrder((o) => {
      const next = [...o]
      const j = i + delta
      if (j < 0 || j >= next.length) return o
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  return (
    <div className="stack" style={{ gap: 10 }}>
      <ol className="player-ranking">
        {order.map((id, i) => (
          <li key={id}>
            <span className="player-ranking__pos">{i + 1}</span>
            <span className="player-ranking__label">{label(id)}</span>
            <button type="button" className="btn btn-ghost btn-sm" aria-label={`Monter ${label(id)}`} disabled={disabled || i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button type="button" className="btn btn-ghost btn-sm" aria-label={`Descendre ${label(id)}`} disabled={disabled || i === order.length - 1} onClick={() => move(i, 1)}>
              ↓
            </button>
          </li>
        ))}
      </ol>
      <button className="btn btn-accent btn-lg btn-block" disabled={disabled || sending} onClick={() => onSubmit(order)}>
        {disabled ? t("Temps écoulé") : sending ? t("Envoi…") : uiText.actions.sendAnswer}
      </button>
    </div>
  )
}

/** Questions du public et idées : publier, puis voter pour les contributions des autres. */
export function ContributionBoard({ kind, contributions, synthesis, myVotes, mine, open, sending, onPost, onVote }: {
  kind: QuestionKind
  contributions: ContributionView[]
  /** Question « Idées » : résumé de la synthèse de l'IA. */
  synthesis?: string | null
  myVotes: string[]
  mine: string[]
  open: boolean
  sending: boolean
  onPost: (text: string) => Promise<boolean>
  onVote: (id: string) => void
}) {
  const [text, setText] = useState('')
  const qa = kind === 'QR'
  return (
    <div className="stack" style={{ gap: 12 }}>
      {synthesis && (
        <section className="player-synthesis" aria-label={t('Synthèse collective')}>
          <strong><Sparkles size={15} aria-hidden="true" /> {t('Synthèse collective')}</strong>
          <p>{synthesis}</p>
          <small>{t('Votez pour les propositions, ou ajoutez vos idées pour l’enrichir.')}</small>
        </section>
      )}
      {open && (
        <form
          className="player-post"
          onSubmit={async (e) => {
            e.preventDefault()
            if (text.trim() && (await onPost(text.trim()))) setText('')
          }}
        >
          <textarea
            className="textarea"
            rows={2}
            maxLength={300}
            placeholder={qa ? t("Votre question") : t("Votre idée")}
            aria-label={qa ? t("Votre question") : t("Votre idée")}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn btn-accent" disabled={!text.trim() || sending}>
            {sending ? t("Envoi…") : t("Publier")}
          </button>
        </form>
      )}
      <ul className="player-contributions">
        {contributions.map((c) => {
          const own = mine.includes(c.id)
          const voted = myVotes.includes(c.id)
          return (
            <li key={c.id} className={c.done ? 'is-done' : ''}>
              <span className="player-contributions__text">
                {c.sourceCount ? <span className="player-synthesis-badge"><Sparkles size={12} aria-hidden="true" /> {t('Synthèse de {n} idées', { n: c.sourceCount })}</span> : null}
                {c.text}
              </span>
              <button
                type="button"
                className={`player-vote ${voted ? 'on' : ''}`}
                aria-pressed={voted}
                aria-label={own ? `${c.votes} vote(s)` : voted ? t("Retirer mon vote") : t("Voter")}
                disabled={!open || own}
                onClick={() => onVote(c.id)}
              >
                ▲ {c.votes}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
