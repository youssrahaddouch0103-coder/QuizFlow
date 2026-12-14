import { Lightbulb } from 'lucide-react'
import StatusIcon, { type StatusTone } from '../../components/StatusIcon'
import { useState } from 'react'
import { api } from '../../api/api'
import type { PlayerState, ReviewItem, ReviewStatus, Verdict } from '../../api/types'
import { ErrorAlert, Spinner } from '../../components/ui'
import { getLang, t, translated } from '../../lib/i18n'
import { playerStore } from '../../lib/playerStore'
import { uiText } from '../../lib/uiText'
import { errorMessage } from '../../lib/uiErrors'
import { QuestionImage } from '../../components/QuestionImage'
import './Review.css'

const VERDICT: Record<ReviewStatus, { tone: StatusTone; label: string; cls: string }> = translated({
  JUSTE: { tone: 'right', label: 'Bonne réponse !', cls: 'is-right' },
  PARTIEL: { tone: 'partial', label: 'En partie juste', cls: 'is-partial' },
  FAUX: { tone: 'wrong', label: 'Ce n’est pas ça…', cls: 'is-wrong' },
  SANS_REPONSE: { tone: 'none', label: 'Pas de réponse', cls: 'is-wrong' },
})

/** Réponse courte, après la fermeture : correction de l'IA (ou « correction en cours »). */
export function ShortAnswerResult({ state }: { state: PlayerState }) {
  const q = state.question!
  const verdict: Verdict | 'SANS_REPONSE' | null = !state.answered ? 'SANS_REPONSE' : state.myVerdict ?? null
  const next = q.index + 1 < q.total ? uiText.participant.waitForNext : uiText.participant.waitForEnd
  return (
    <div className="player-center">
      {verdict === null ? (
        <>
          <Spinner />
          <h2>{t('Correction en cours…')}</h2>
          <p className="muted">{t('L’IA compare votre réponse à la réponse attendue.')}</p>
        </>
      ) : (
        <>
          <StatusIcon tone={VERDICT[verdict].tone} />
          <h2>{VERDICT[verdict].label}</h2>
          {state.myFeedback && <p className="short-feedback">{state.myFeedback}</p>}
        </>
      )}
      <div className="short-compare">
        {state.myText && (
          <p>
            <small>{t('Votre réponse')}</small>
            <span>{state.myText}</span>
          </p>
        )}
        {state.closed?.expectedAnswer && (
          <p className="is-expected">
            <small>{t('Réponse attendue')}</small>
            <span>{state.closed.expectedAnswer}</span>
          </p>
        )}
      </div>
      <p className="muted small">{t(next)}</p>
    </div>
  )
}

/** Révision de fin de quiz : les questions ratées d'abord, avec la bonne réponse et une explication. */
export default function Review({ code }: { code: string }) {
  const [items, setItems] = useState<ReviewItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = async () => {
    const identity = playerStore.get(code)
    if (!identity) return
    setLoading(true)
    setError(null)
    try {
      setItems((await api.review(code, identity.token, getLang())).items)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  if (!items) {
    return (
      <div className="review-start">
        <ErrorAlert message={error} />
        <button type="button" className="btn btn-accent btn-lg" disabled={loading} onClick={() => void open()}>
          {loading ? t('Préparation de votre révision…') : t('Revoir mes réponses')}
        </button>
        {loading && <p className="muted small">{t('L’IA prépare des explications, quelques secondes…')}</p>}
      </div>
    )
  }

  const missed = items.filter((i) => i.status !== 'JUSTE').length
  return (
    <section className="review" aria-label={t('Révision')}>
      <h3>{missed === 0 ? t('Sans faute, bravo !') : missed === 1 ? t('1 question à revoir') : t('{n} questions à revoir', { n: missed })}</h3>
      <ol className="review-list">
        {items.map((item) => {
          const v = VERDICT[item.status]
          return (
            <li key={item.questionId} className={`review-item ${v.cls}`}>
              <div className="review-item__head">
                <StatusIcon tone={v.tone} size={15} small />
                <strong>{item.text}</strong>
              </div>
              {item.imageId && item.status !== 'JUSTE' && <QuestionImage id={item.imageId} zoomable />}
              {item.status !== 'JUSTE' && (
                <>
                  <p>
                    <small>{t('Votre réponse')}</small>
                    {item.myAnswer || <em>{t('Pas de réponse')}</em>}
                  </p>
                  <p className="is-expected">
                    <small>{t('Bonne réponse')}</small>
                    {item.correctAnswer}
                  </p>
                  {item.feedback && <p className="review-item__feedback">{item.feedback}</p>}
                  {item.explanation && (
                    <p className="review-item__explanation">
                      <Lightbulb size={15} aria-hidden="true" /> {item.explanation}
                    </p>
                  )}
                </>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
