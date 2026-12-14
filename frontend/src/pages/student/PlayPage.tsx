import { User } from 'lucide-react'
import StatusIcon, { type StatusTone } from '../../components/StatusIcon'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { api, type AnswerPayload } from '../../api/api'
import { ApiError } from '../../api/client'
import { errorMessage } from '../../lib/uiErrors'
import type { ContributionsUpdate, LiveEvent, PlayerState, QuestionLive, TranslationView } from '../../api/types'
import { ChoiceLetter, ConnectionIndicator, ErrorAlert, Spinner } from '../../components/ui'
import { isContribution, percent } from '../../lib/format'
import { playerStore } from '../../lib/playerStore'
import { uiText } from '../../lib/uiText'
import { useSessionChannel } from '../../realtime/useSessionChannel'
import { CountdownRing } from '../../components/Timers'
import { useCountdown } from '../../components/useCountdown'
import { ContributionBoard, RankingAnswer, RatingAnswer, TextAnswer } from './PlayInputs'
import Review, { ShortAnswerResult } from './Review'
import { t, LANGS, type Lang } from '../../lib/i18n'
import LanguageMenu from '../../components/LanguageMenu'
import ThemeToggle from '../../components/ThemeToggle'
import { translatePlayerState } from '../../lib/liveTranslation'
import { QuestionImage } from '../../components/QuestionImage'

/** Écran de l'étudiant pendant la session (mobile d'abord). */
export default function PlayPage() {
  const { code: rawCode } = useParams()
  const code = rawCode?.toUpperCase() ?? ''
  const navigate = useNavigate()
  const identity = playerStore.get(code)
  const [state, setState] = useState<PlayerState | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const reload = useCallback(async () => {
    if (!identity) return
    try {
      const s = await api.playerState(code, identity.token)
      setState(s)
      setSelected(s.myChoiceIds ?? [])
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        playerStore.clear(code)
        navigate(`/join/${code}`, { replace: true })
      } else {
        setError(errorMessage(e))
      }
    }
    // identity.token suffit : l'objet identity change à chaque rendu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, identity?.token, navigate])

  useEffect(() => {
    void reload()
  }, [reload])

  const onEvent = useCallback(
    (event: LiveEvent) => {
      if (event.type === 'QUESTION_OPENED') {
        const question = event.payload as QuestionLive
        setSelected([])
        setError(null)
        setState((s) =>
          s
            ? { ...s, state: 'QUESTION_OUVERTE', question, answered: false, myChoiceIds: [], closed: undefined, myAnswerCorrect: undefined, contributions: [], myVotes: [], myContributions: [], synthesis: null }
            : s,
        )
      } else if (event.type === 'CONTRIBUTIONS') {
        const update = event.payload as ContributionsUpdate
        setState((s) => (s && s.question?.id === update.questionId ? { ...s, contributions: update.contributions, synthesis: update.synthesis } : s))
      } else if (event.type === 'QUESTION_CLOSED' || event.type === 'SESSION_ENDED' || event.type === 'ANSWERS_GRADED') {
        void reload()
      } else if (event.type === 'SESSION_CANCELLED') {
        setState((s) => (s ? { ...s, state: 'ANNULEE' } : s))
      }
    },
    [reload],
  )

  const finished = state?.state === 'TERMINEE' || state?.state === 'ANNULEE'
  const status = useSessionChannel({ code: finished ? undefined : code, onEvent, onConnected: reload })
  const secondsLeft = useCountdown(state?.question, state?.state === 'QUESTION_OUVERTE')

  const [contentLanguage, setContentLanguage] = useState<Lang | ''>('')
  const [translationAttempt, setTranslationAttempt] = useState(0)
  const [translationResult, setTranslationResult] = useState<{
    key: string; view?: TranslationView; error?: string
  } | null>(null)
  const liveQuestion = state && (state.state === 'QUESTION_OUVERTE' || state.state === 'QUESTION_FERMEE') ? state.question : null
  const translationKey = identity && liveQuestion && contentLanguage
    ? JSON.stringify([code, liveQuestion.id, contentLanguage, state?.contributions, state?.synthesis])
    : null
  useEffect(() => {
    if (!translationKey || !identity || !contentLanguage) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void api.playerTranslation(code, identity.token, contentLanguage).then(view => {
        if (!cancelled) setTranslationResult({ key: translationKey, view })
      }).catch(() => {
        if (!cancelled) setTranslationResult({ key: translationKey, error: t('La traduction est indisponible. Réessayez.') })
      })
    }, 300)
    return () => { cancelled = true; window.clearTimeout(timer) }
    // La clé identifie le contenu et la langue, indépendamment des autres rendus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [translationKey, translationAttempt])
  const currentTranslation = translationResult?.key === translationKey ? translationResult : null
  const translation = currentTranslation?.view
  const shown = state && translation ? translatePlayerState(state, translation) : state

  if (!identity) return <Navigate to={`/join/${code}`} replace />

  const toggle = (choiceId: string) => {
    if (!state?.question) return
    if (state.question.choiceMode === 'UNIQUE') setSelected([choiceId])
    else setSelected((sel) => (sel.includes(choiceId) ? sel.filter((x) => x !== choiceId) : [...sel, choiceId]))
  }

  const send = async (payload: AnswerPayload) => {
    if (!state?.question) return
    setSending(true)
    setError(null)
    try {
      await api.answer(code, identity.token, state.question.id, payload)
      setState((s) => (s ? { ...s, answered: true, myChoiceIds: payload.choiceIds ?? [] } : s))
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'ALREADY_ANSWERED' || e.code === 'QUESTION_CLOSED')) void reload()
      setError(errorMessage(e))
    } finally {
      setSending(false)
    }
  }

  const submit = () => {
    if (selected.length > 0) void send({ choiceIds: selected })
  }

  /** Questions du public et idées : renvoie true si la contribution a été publiée. */
  const post = async (text: string) => {
    if (!state?.question) return false
    setSending(true)
    setError(null)
    try {
      const c = await api.contribute(code, identity.token, state.question.id, text)
      setState((s) =>
        s
          ? {
              ...s,
              myContributions: [...(s.myContributions ?? []), c.id],
              contributions: s.contributions?.some((x) => x.id === c.id) ? s.contributions : [...(s.contributions ?? []), c],
            }
          : s,
      )
      return true
    } catch (e) {
      setError(errorMessage(e))
      return false
    } finally {
      setSending(false)
    }
  }

  const vote = async (contributionId: string) => {
    setError(null)
    try {
      const { voted } = await api.vote(code, identity.token, contributionId)
      setState((s) => {
        if (!s) return s
        const votes = (s.myVotes ?? []).filter((id) => id !== contributionId)
        return { ...s, myVotes: voted ? [...votes, contributionId] : votes }
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div className="player">
      <div className="player-top">
        <span className="player-pseudo"><User size={15} aria-hidden="true" /> {identity.pseudo}</span>
        <span className="muted small">{state?.title}</span>
        {!finished && <ConnectionIndicator status={status} />}
        <LanguageMenu />
        <ThemeToggle />
      </div>
      <div className="player-body">
        <ErrorAlert message={error} />
        {!state && (
          <div className="player-center">
            <Spinner />
          </div>
        )}
        {liveQuestion && (
          <div className="player-translation">
            <label htmlFor="question-language">{t('Traduire')}</label>
            <select id="question-language" className="select" value={contentLanguage}
              onChange={event => {
                setContentLanguage(event.target.value as Lang | '')
                setTranslationResult(null)
              }}>
              <option value="">{t('Texte d’origine')}</option>
              {LANGS.map(language => <option key={language.code} value={language.code} lang={language.code}>{language.label}</option>)}
            </select>
          </div>
        )}
        {translationKey && !currentTranslation && <p className="muted small" role="status">{t('Traduction en cours…')}</p>}
        {currentTranslation?.error && (
          <div role="alert">
            <p>{currentTranslation.error}</p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => {
              setTranslationResult(null)
              setTranslationAttempt(value => value + 1)
            }}>{t('Réessayer')}</button>
          </div>
        )}
        {shown && (
          <div className="player-content" lang={translation ? contentLanguage || undefined : undefined}
            dir={translation ? contentLanguage === 'ar' ? 'rtl' : 'ltr' : 'auto'}>
          <PlayerContent
            state={shown}
            selected={selected}
            sending={sending}
            secondsLeft={secondsLeft}
            onToggle={toggle}
            onSubmit={submit}
            onSend={send}
            onPost={post}
            onVote={vote}
          />
          </div>
        )}
      </div>
    </div>
  )
}

interface ContentProps {
  state: PlayerState
  selected: string[]
  sending: boolean
  secondsLeft: number | null
  onToggle: (id: string) => void
  onSubmit: () => void
  onSend: (payload: AnswerPayload) => void
  onPost: (text: string) => Promise<boolean>
  onVote: (id: string) => void
}

function PlayerContent({ state, selected, sending, secondsLeft, onToggle, onSubmit, onSend, onPost, onVote }: ContentProps) {
  const q = state.question
  const timeUp = secondsLeft === 0
  const ring = secondsLeft !== null && q?.durationSeconds ? <CountdownRing seconds={secondsLeft} total={q.durationSeconds} size={56} /> : null

  if (state.state === 'EN_ATTENTE') {
    return (
      <div className="player-center">
        <StatusIcon tone="ready" />
        <h2>{t("Vous êtes dans la session !")}</h2>
        <p className="muted">{t("La première question va bientôt s’afficher ici.")}</p>
        <Spinner />
      </div>
    )
  }

  const kind = q?.kind ?? 'CHOIX'
  // Réponses illustrées : affichées en grille de cartes, l'image au-dessus du libellé.
  const withImages = !!q?.choices.some((c) => c.imageId)
  const head = q && (
    <>
      <div className="player-question-head">
        <span className="badge badge-primary">
          {t('Question {n} / {total}', { n: q.index + 1, total: q.total })}
          {kind === 'CHOIX' && q.choiceMode === 'MULTIPLE' ? t(" · plusieurs réponses") : ''}
        </span>
        {ring}
      </div>
      <div className="player-question">{q.text}</div>
      {q.imageId && <QuestionImage id={q.imageId} zoomable />}
    </>
  )

  // Questions du public et idées : on reste sur la liste, ouverte puis en lecture seule.
  if ((state.state === 'QUESTION_OUVERTE' || state.state === 'QUESTION_FERMEE') && q && isContribution(kind)) {
    return (
      <>
        {head}
        <ContributionBoard
          key={q.id}
          kind={kind}
          contributions={state.contributions ?? []}
          synthesis={state.synthesis}
          myVotes={state.myVotes ?? []}
          mine={state.myContributions ?? []}
          open={state.state === 'QUESTION_OUVERTE' && !timeUp}
          sending={sending}
          onPost={onPost}
          onVote={onVote}
        />
      </>
    )
  }

  if (state.state === 'QUESTION_OUVERTE' && q && !state.answered && kind !== 'CHOIX') {
    return (
      <>
        {head}
        {(kind === 'NUAGE' || kind === 'TEXTE' || kind === 'COURTE') && <TextAnswer key={q.id} kind={kind} disabled={timeUp} sending={sending} onSubmit={(text) => onSend({ text })} />}
        {kind === 'NOTE' && <RatingAnswer key={q.id} disabled={timeUp} sending={sending} onSubmit={(value) => onSend({ value })} />}
        {kind === 'CLASSEMENT' && <RankingAnswer key={q.id} choices={q.choices} disabled={timeUp} sending={sending} onSubmit={(order) => onSend({ choiceIds: order })} />}
      </>
    )
  }

  if (state.state === 'QUESTION_OUVERTE' && q && !state.answered) {
    return (
      <>
        {head}
        <div className={`stack ${withImages ? 'answers-with-images' : ''}`} style={{ gap: 10 }}>
          {q.choices.map((c, i) => (
            <button key={c.id} className={`answer-btn ${selected.includes(c.id) ? 'selected' : ''}`} disabled={timeUp} onClick={() => onToggle(c.id)}>
              {c.imageId && <QuestionImage id={c.imageId} variant="choice" />}
              <ChoiceLetter index={i} />
              {c.label}
            </button>
          ))}
        </div>
        <button className="btn btn-accent btn-lg btn-block" disabled={sending || selected.length === 0 || timeUp} onClick={onSubmit}>
          {timeUp ? t("Temps écoulé") : sending ? t("Envoi…") : uiText.actions.sendAnswer}
        </button>
      </>
    )
  }

  if (state.state === 'QUESTION_OUVERTE' && state.answered) {
    return (
      <div className="player-center">
        <StatusIcon tone="sent" />
        <h2>{t("Réponse envoyée")}</h2>
        {ring}
        <p className="muted">{t("En attente de la fin de la question…")}</p>
      </div>
    )
  }

  if (state.state === 'QUESTION_FERMEE' && q && kind === 'COURTE') {
    return <ShortAnswerResult state={state} />
  }

  if (state.state === 'QUESTION_FERMEE' && q && kind !== 'CHOIX') {
    return (
      <div className="player-center">
        <StatusIcon tone={state.answered ? 'sent' : 'none'} />
        <h2>{state.answered ? t("Merci pour votre réponse !") : t("Pas de réponse")}</h2>
        <p className="muted small">{q.index + 1 < q.total ? uiText.participant.waitForNext : uiText.participant.waitForEnd}</p>
      </div>
    )
  }

  if (state.state === 'QUESTION_FERMEE' && q) {
    const closed = state.closed
    // Question notée : elle a au moins une bonne réponse.
    const quiz = state.type === 'QUIZ' && (state.closed?.correctChoiceIds.length ?? 0) > 0
    const total = closed?.answerCount ?? 0
    let headline = t("Merci pour votre réponse !")
    let tone: StatusTone = 'stats'
    if (quiz) {
      if (!state.answered) {
        headline = t("Pas de réponse")
        tone = 'none'
      } else if (state.myAnswerCorrect) {
        headline = t("Bonne réponse !")
        tone = 'right'
      } else {
        headline = t("Ce n’est pas ça…")
        tone = 'wrong'
      }
    }
    return (
      <>
        <div className="player-center" style={{ flex: 'none' }}>
          <StatusIcon tone={tone} />
          <h2>{headline}</h2>
        </div>
        <div className="player-question" style={{ fontSize: '1.1rem' }}>
          {q.text}
        </div>
        {q.imageId && <QuestionImage id={q.imageId} zoomable />}
        <div className={`stack ${withImages ? 'answers-with-images' : ''}`} style={{ gap: 10 }}>
          {q.choices.map((c, i) => {
            const isCorrect = closed?.correctChoiceIds.includes(c.id)
            const mine = state.myChoiceIds.includes(c.id)
            const cls = quiz ? (isCorrect ? 'correct' : mine ? 'wrong' : '') : mine ? 'selected' : ''
            return (
              <button key={c.id} className={`answer-btn ${cls}`} disabled>
                {c.imageId && <QuestionImage id={c.imageId} variant="choice" />}
                <ChoiceLetter index={i} />
                {c.label}
                <span className="pct">{percent(closed?.distribution[c.id] ?? 0, total)}%</span>
              </button>
            )
          })}
        </div>
        <p className="muted small" style={{ textAlign: 'center' }}>
          {q.index + 1 < q.total ? uiText.participant.waitForNext : uiText.participant.waitForEnd}
        </p>
      </>
    )
  }

  if (state.state === 'TERMINEE') {
    const r = state.result
    return (
      <div className="player-center">
        <StatusIcon tone="end" />
        <h2>{t("Session terminée")}</h2>
        {r && r.questionCount > 0 ? (
          <>
            <p style={{ fontSize: '2.4rem', fontWeight: 800 }}>
              {r.score} / {r.questionCount}
            </p>
            <p className="muted">
              {r.rank === 1 ? t('Vous êtes 1er sur {total} participant(s).', { total: r.participantCount }) : t('Vous êtes {rank}e sur {total} participant(s).', { rank: r.rank, total: r.participantCount })}
            </p>
          </>
        ) : (
          <p className="muted">{t("Merci pour votre participation !")}</p>
        )}
        {state.type === 'QUIZ' && r && r.questionCount > 0 && <Review code={state.code} />}
        <Link to="/join" className="btn btn-outline">
          {t("Rejoindre une autre session")}
        </Link>
      </div>
    )
  }

  if (state.state === 'ANNULEE') {
    return (
      <div className="player-center">
        <StatusIcon tone="cancel" />
        <h2>{t("Session annulée")}</h2>
        <Link to="/join" className="btn btn-outline">
          {t("Rejoindre une autre session")}
        </Link>
      </div>
    )
  }

  return (
    <div className="player-center">
      <Spinner />
    </div>
  )
}
