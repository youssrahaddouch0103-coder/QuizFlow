import { Languages, Users } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/api'
import { tokenStore } from '../../api/client'
import { errorMessage } from '../../lib/uiErrors'
import type { LiveEvent, LiveStats, ParticipantJoinedPayload, ResultsView, TeacherSessionView } from '../../api/types'
import { KindResults } from '../../components/KindResults'
import { isContribution } from '../../lib/format'
import { uiText } from '../../lib/uiText'
import { ConnectionIndicator, ErrorAlert, Brand, PageLoader, ResultBars, StateBadge } from '../../components/ui'
import { CountdownRing, SessionClock } from '../../components/Timers'
import { useCountdown } from '../../components/useCountdown'
import { useSessionChannel } from '../../realtime/useSessionChannel'
import { getLang, t } from '../../lib/i18n'
import { translateStats, useLiveTranslation } from '../../lib/liveTranslation'
import { QuestionImage } from '../../components/QuestionImage'

// Fond 3D de l'écran projeté, chargé à part.

const TIMER_OPTIONS = [0, 10, 20, 30, 45, 60, 90, 120]
const AUTO_NEXT_DELAY = 6 // secondes d'affichage de la correction avant la question suivante

function readPref(key: string, fallback: number) {
  try {
    const v = Number(localStorage.getItem(key))
    return Number.isFinite(v) && localStorage.getItem(key) !== null ? v : fallback
  } catch {
    return fallback
  }
}

function writePref(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    /* stockage indisponible : le réglage vaut pour cette page seulement */
  }
}

/** Écran projeté par l'enseignant pendant le cours (W3 à W6). */
export default function LiveSessionPage({ inOffice = false, inPane = false, panePath }: { inOffice?: boolean; inPane?: boolean; panePath?: string }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const panel = panePath ?? (inPane ? '/office/panel' : undefined)
  const officeLayout = inOffice || !!panel
  const returnPath = panel ?? (inOffice ? '/office' : '/dashboard')
  const returnLabel = panel ? t("Retour au panneau") : inOffice ? t("Retour à la diapositive") : t("Retour aux activités")
  const [view, setView] = useState<TeacherSessionView | null>(null)
  const [results, setResults] = useState<ResultsView | null>(null)
  const [publicUrl, setPublicUrl] = useState<string>(window.location.origin)
  const [error, setError] = useState<string | null>(null)
  const [synthesizing, setSynthesizing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<'end' | 'cancel' | null>(null)
  const [showLive, setShowLive] = useState(true)
  // Minuteur par question et enchaînement automatique, mémorisés pour les prochaines sessions.
  const [timerSeconds, setTimerSeconds] = useState(() => readPref('quizflow.timerSeconds', 0))
  const [autoNext, setAutoNext] = useState(() => readPref('quizflow.autoNext', 0) === 1)
  const [autoNextIn, setAutoNextIn] = useState<number | null>(null)
  const [autoNextCancelled, setAutoNextCancelled] = useState<string | null>(null)
  const goNextRef = useRef<(() => void) | null>(null)

  const reload = useCallback(async () => {
    if (!id) return
    try {
      const v = await api.getSession(id)
      setView(v)
      if (v.state === 'TERMINEE') setResults(await api.sessionResults(id))
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [id])

  useEffect(() => {
    void reload()
    api
      .publicConfig()
      .then((c) => c.publicUrl && setPublicUrl(c.publicUrl.replace(/\/$/, '')))
      .catch(() => undefined)
  }, [reload])

  const active = view && ['EN_ATTENTE', 'QUESTION_OUVERTE', 'QUESTION_FERMEE'].includes(view.state)

  const onEvent = useCallback(
    (event: LiveEvent) => {
      switch (event.type) {
        case 'PARTICIPANT_JOINED': {
          const p = event.payload as ParticipantJoinedPayload
          setView((v) => {
            if (!v) return v
            const participants = v.participants.includes(p.pseudo) ? v.participants : [...v.participants, p.pseudo]
            // Plusieurs arrivées simultanées : on garde le plus grand des deux comptages.
            return { ...v, participants, participantCount: Math.max(p.participantCount, participants.length) }
          })
          break
        }
        case 'ANSWER_STATS': {
          const s = event.payload as LiveStats
          setView((v) => (v && v.currentQuestion?.id === s.questionId ? { ...v, stats: s } : v))
          break
        }
        case 'SESSION_RESULTS':
          setResults(event.payload as ResultsView)
          break
        case 'QUESTION_CLOSED':
          // Fermeture par le minuteur (côté serveur) : on recharge pour afficher la correction.
          void reload()
          break
        case 'SESSION_CANCELLED':
          navigate(returnPath)
          break
        default:
          break
      }
    },
    [navigate, reload, returnPath],
  )

  const status = useSessionChannel({
    code: active ? view?.code : undefined,
    teacherToken: tokenStore.get(),
    onEvent,
    onConnected: reload,
  })

  const act = async (fn: () => Promise<TeacherSessionView | ResultsView>) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fn()
      if ('leaderboard' in res) {
        setResults(res)
        setView((v) => (v ? { ...v, state: 'TERMINEE' } : v))
      } else {
        setView(res)
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const changeTimer = (v: number) => {
    setTimerSeconds(v)
    writePref('quizflow.timerSeconds', v)
  }
  const changeAutoNext = (v: boolean) => {
    setAutoNext(v)
    writePref('quizflow.autoNext', v ? 1 : 0)
  }
  const timerArg = timerSeconds > 0 ? timerSeconds : undefined

  // Compte à rebours de la question ouverte (null = pas de minuteur).
  const secondsLeft = useCountdown(view?.currentQuestion, view?.state === 'QUESTION_OUVERTE')

  // Public multilingue : ce que le public écrit (idées, questions, textes libres) traduit pour l'animateur.
  const lang = getLang()
  const [translateLive, setTranslateLive] = useState(true)
  const liveKind = view?.currentQuestion?.kind
  const writtenByPublic = liveKind === 'QR' || liveKind === 'IDEES' || liveKind === 'TEXTE'
  const translationKey = view && writtenByPublic && translateLive && (view.state === 'QUESTION_OUVERTE' || view.state === 'QUESTION_FERMEE')
    ? [view.currentQuestion?.id, lang, (view.stats?.contributions ?? []).map((c) => c.id).join(','), (view.stats?.texts ?? []).join('\u0001'), view.stats?.synthesis ?? ''].join('|')
    : null
  const translation = useLiveTranslation(translationKey, () => api.sessionTranslation(view!.id, lang))

  // Filet de sécurité : si l'événement de fermeture n'arrive pas, on recharge 2 s après la fin du minuteur.
  useEffect(() => {
    if (secondsLeft !== 0 || view?.state !== 'QUESTION_OUVERTE') return
    const t = window.setTimeout(() => void reload(), 2000)
    return () => window.clearTimeout(t)
  }, [secondsLeft, view?.state, reload])

  // Enchaînement automatique : après la correction, question suivante (seulement avec un minuteur).
  const closedQuestionId = view?.state === 'QUESTION_FERMEE' ? view.currentQuestion?.id ?? null : null
  const hasNext = !!view && view.currentIndex !== undefined && view.currentIndex + 1 < view.questionCount
  const shouldAutoNext = autoNext && timerSeconds > 0 && closedQuestionId !== null && hasNext && autoNextCancelled !== closedQuestionId
  useEffect(() => {
    if (!shouldAutoNext) {
      setAutoNextIn(null)
      return
    }
    let left = AUTO_NEXT_DELAY
    setAutoNextIn(left)
    const t = window.setInterval(() => {
      left -= 1
      setAutoNextIn(left)
      if (left <= 0) {
        window.clearInterval(t)
        setAutoNextIn(null)
        goNextRef.current?.()
      }
    }, 1000)
    return () => window.clearInterval(t)
  }, [shouldAutoNext, closedQuestionId])

  if (!view) return error ? <div className="container"><ErrorAlert message={error} /></div> : <PageLoader />

  const joinUrl = `${publicUrl}/join/${view.code}`
  const displayHost = joinUrl.replace(/^https?:\/\//, '').replace(`/join/${view.code}`, '/join')
  const isLast = view.currentIndex !== undefined && view.currentIndex + 1 >= view.questionCount
  const q = view.currentQuestion
  const closed = view.state === 'QUESTION_FERMEE'
  const distribution = (closed ? view.closed?.distribution : view.stats?.distribution) ?? {}
  const answerCount = (closed ? view.closed?.answerCount : view.stats?.answerCount) ?? 0
  const correctIds = view.closed?.correctChoiceIds ?? []
  const running = view.state === 'QUESTION_OUVERTE' || view.state === 'QUESTION_FERMEE'
  const kind = q?.kind ?? 'CHOIX'
  const contribution = isContribution(kind)
  const countLabel = kind === 'QR' ? 'questions' : kind === 'IDEES' ? t("idées") : t("réponses")
  /** Intelligence collective : l'IA regroupe les idées proches (un appel peut prendre quelques secondes). */
  const synthesize = async () => {
    setSynthesizing(true)
    setError(null)
    try {
      const stats = await api.synthesizeIdeas(view.id, getLang())
      setView((v) => (v ? { ...v, stats } : v))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSynthesizing(false)
    }
  }
  const moderate = async (contributionId: string, change: { done?: boolean; hidden?: boolean }) => {
    try {
      const stats = await api.moderate(view.id, contributionId, change)
      setView((v) => (v ? { ...v, stats } : v))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  goNextRef.current = () => void act(() => api.nextQuestion(view.id, timerArg))

  const endPrompt = t("Terminer la session maintenant ? Les résultats seront calculés sur les questions déjà posées.")
  const cancelPrompt = t("Annuler cette session ?")
  const applySessionAction = (action: 'end' | 'cancel') =>
    void act(action === 'end' ? () => api.endSession(view.id) : () => api.cancelSession(view.id))
  const confirmSessionAction = (action: 'end' | 'cancel') => {
    if (officeLayout) {
      setConfirmation(action)
    } else if (window.confirm(action === 'end' ? endPrompt : cancelPrompt)) {
      applySessionAction(action)
    }
  }

  const timerSettings = (
    <div className="timer-settings">
      <label>
        {t("Minuteur")}
        <select className="select" value={timerSeconds} onChange={(e) => changeTimer(Number(e.target.value))}>
          {TIMER_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 0 ? t("Sans (je ferme moi-même)") : s < 60 ? `${s} secondes` : `${s / 60} min${s % 60 ? ` ${s % 60} s` : ''}`}
            </option>
          ))}
        </select>
      </label>
      <label className={`timer-settings__auto ${timerSeconds === 0 ? 'is-disabled' : ''}`} title={timerSeconds === 0 ? t("Choisissez d’abord un minuteur") : undefined}>
        <input type="checkbox" checked={autoNext && timerSeconds > 0} disabled={timerSeconds === 0} onChange={(e) => changeAutoNext(e.target.checked)} />
        {t("Enchaîner automatiquement")}
      </label>
    </div>
  )

  return (
    <div className={officeLayout ? "presenter presenter--office" : "presenter"}>
      <div className="presenter-bar">
        {inOffice && active ? (
          <span className="brand"><Brand /></span>
        ) : (
          <Link to={returnPath} className="brand"><Brand /></Link>
        )}
        <strong className="muted">{view.activityTitle}</strong>
        <StateBadge state={view.state} />
        <span className="spacer" />
        {active && (
          <span className="muted">
            {t("Code de session")}{' '}<strong style={{ color: 'var(--primary)', letterSpacing: '0.08em' }}>{view.code}</strong>
          </span>
        )}
        <SessionClock startedAt={view.startedAt} endedAt={view.endedAt} />
        <span className="badge badge-icon"><Users size={14} /> {view.participantCount}</span>
        {active && <ConnectionIndicator status={status} />}
        {running && (
          <button className="btn btn-ghost btn-sm presenter-end" disabled={busy} onClick={() => confirmSessionAction('end')}>
            {t("Terminer la session")}
          </button>
        )}
      </div>

      <div className="presenter-body">
        <ErrorAlert message={error} />
        {confirmation && (
          <div className="alert alert-warning stack" role="alert">
            <p>{confirmation === 'end' ? endPrompt : cancelPrompt}</p>
            <div className="row">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmation(null)}>{t("Revenir")}</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => {
                setConfirmation(null)
                applySessionAction(confirmation)
              }}>{t("Confirmer")}</button>
            </div>
          </div>
        )}

        {view.state === 'EN_ATTENTE' && (
          <div className="lobby">
            <div className="qr-box">
              <QRCodeSVG value={joinUrl} size={260} level="M" />
            </div>
            <div className="stack" style={{ gap: 18 }}>
              <p className="join-url">
                {t('Scannez le QR code ou allez sur')} <strong dir="ltr">{displayHost}</strong> {t('avec le code')}
              </p>
              <div className="big-code">{view.code}</div>
              <div className="counter">
                {view.participantCount} <small>{t("participant(s) connecté(s)")}</small>
              </div>
              <div className="participants">
                {view.participants.map((p) => (
                  <span key={p} className="participant-chip">
                    {p}
                  </span>
                ))}
              </div>
              {publicUrl.includes('localhost') && (
                <p className="alert alert-warning small">
                  {t("Cette adresse fonctionne uniquement sur cet ordinateur. Pour participer sur téléphone, utilisez une adresse accessible depuis le même réseau.")}
                </p>
              )}
            </div>
          </div>
        )}

        {q && (view.state === 'QUESTION_OUVERTE' || view.state === 'QUESTION_FERMEE') && (
          <>
            <div className="stack" style={{ gap: 10 }}>
              <div className="row">
                <span className="badge badge-primary">
                  {t('Question {n} / {total}', { n: q.index + 1, total: q.total })}
                </span>
                {kind === 'CHOIX' && q.choiceMode === 'MULTIPLE' && <span className="badge">{t("Plusieurs réponses possibles")}</span>}
                <span className="spacer" />
                <div className="counter">
                  {contribution ? (
                    <>
                      {answerCount} <small>{countLabel}</small>
                    </>
                  ) : (
                    <>
                      {answerCount} <small>/ {view.stats?.participantCount ?? view.participantCount} {countLabel}</small>
                    </>
                  )}
                </div>
                {secondsLeft !== null && q.durationSeconds && <CountdownRing seconds={secondsLeft} total={q.durationSeconds} size={72} />}
              </div>
              {!contribution && (
                <div className="progress">
                  <div style={{ width: `${(100 * answerCount) / Math.max(1, view.stats?.participantCount ?? view.participantCount)}%` }} />
                </div>
              )}
            </div>
            <div className="question-title">{q.text}</div>
            {q.imageId && <div className="presenter-image"><QuestionImage id={q.imageId} zoomable /></div>}
            {writtenByPublic && (
              <label className="live-translate-toggle">
                <input type="checkbox" checked={translateLive} onChange={(e) => setTranslateLive(e.target.checked)} />
                <Languages size={16} aria-hidden="true" /> {t('Traduire les échanges du public en français')}
              </label>
            )}
            {kind !== 'CHOIX' ? (
              showLive || closed || contribution ? (
                <KindResults
                  kind={kind}
                  data={{ ...(translateLive ? translateStats(view.stats, translation) : view.stats) ?? {}, expectedAnswer: view.closed?.expectedAnswer }}
                  onModerate={contribution ? moderate : undefined}
                  onSynthesize={kind === 'IDEES' ? synthesize : undefined}
                  synthesizing={synthesizing}
                />
              ) : null
            ) : showLive || closed ? (
              <ResultBars
                items={q.choices.map((c) => ({ id: c.id, label: c.label, count: distribution[c.id] ?? 0, correct: correctIds.includes(c.id), imageId: c.imageId }))}
                total={answerCount}
                revealCorrect={closed && correctIds.length > 0}
              />
            ) : (
              <ResultBars items={q.choices.map((c) => ({ id: c.id, label: c.label, count: 0, imageId: c.imageId }))} total={0} />
            )}
          </>
        )}

        {view.state === 'TERMINEE' && (
          <div className="stack" style={{ gap: 20 }}>
            <h1>{t("Session terminée")}</h1>
            {results ? (
              <>
                <div className="kpis">
                  <div className="kpi">
                    <div className="value">{results.session.participantCount}</div>
                    <div className="label">{t("participants")}</div>
                  </div>
                  <div className="kpi">
                    <div className="value">{results.questions.length}</div>
                    <div className="label">{t("questions")}</div>
                  </div>
                  {view.activityType === 'QUIZ' && (
                    <div className="kpi">
                      <div className="value">{averageSuccess(results)}%</div>
                      <div className="label">{t("de bonnes réponses")}</div>
                    </div>
                  )}
                </div>
                {view.activityType === 'QUIZ' && results.leaderboard.length > 0 && (
                  <div className="podium">
                    <h2>{t("Classement")}</h2>
                    {results.leaderboard.slice(0, 5).map((e) => (
                      <div key={e.pseudo} className={`podium-row r${e.rank}`}>
                        <span className="podium-rank">{e.rank}</span>
                        {e.pseudo}
                        <span className="spacer" />
                        <strong>{e.score > 1 ? t('{n} pts', { n: e.score }) : t('{n} pt', { n: e.score })}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <PageLoader />
            )}
          </div>
        )}
      </div>

      <div className="presenter-footer">
        {view.state === 'EN_ATTENTE' && (
          <>
            <button className="btn btn-ghost" disabled={busy} onClick={() => confirmSessionAction('cancel')}>
              {t("Annuler la session")}
            </button>
            <span className="spacer" />
            {timerSettings}
            <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => act(() => api.startSession(view.id, timerArg))}>
              {t("Démarrer")}
            </button>
          </>
        )}
        {view.state === 'QUESTION_OUVERTE' && (
          <>
            <label className="row small muted" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={showLive} onChange={(e) => setShowLive(e.target.checked)} /> {t("Afficher les réponses en direct")}
            </label>
            <span className="spacer" />
            <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => act(() => api.closeQuestion(view.id))}>
              {t("Fermer les réponses")}
            </button>
          </>
        )}
        {view.state === 'QUESTION_FERMEE' && (
          <>
            {autoNextIn !== null ? (
              <span className="auto-next">
                {t('Question suivante dans {s} s', { s: Math.max(0, autoNextIn) })}
                <button className="btn btn-ghost btn-sm" onClick={() => setAutoNextCancelled(closedQuestionId)}>
                  {t("Rester ici")}
                </button>
              </span>
            ) : (
              !isLast && timerSettings
            )}
            <span className="spacer" />
            {isLast ? (
              <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => act(() => api.endSession(view.id))}>
                {t("Terminer et voir les résultats")}
              </button>
            ) : (
              <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => act(() => api.nextQuestion(view.id, timerArg))}>
                {t("Question suivante →")}
              </button>
            )}
          </>
        )}
        {view.state === 'TERMINEE' && (
          <>
            <Link className="btn btn-outline" to={returnPath}>
              {returnLabel}
            </Link>
            <span className="spacer" />
            {!panel && (
              <Link className="btn btn-primary" to={`${inOffice ? '/office' : ''}/sessions/${view.id}/results`}>
                {uiText.actions.viewResults}
              </Link>
            )}
          </>
        )}
        {view.state === 'ANNULEE' && (
          <Link className="btn btn-outline" to={returnPath}>
            {returnLabel}
          </Link>
        )}
      </div>
    </div>
  )
}

function averageSuccess(r: ResultsView): number {
  const rates = r.questions.map((q) => q.successRate).filter((x): x is number => x !== undefined && x !== null)
  if (rates.length === 0) return 0
  return Math.round((100 * rates.reduce((a, b) => a + b, 0)) / rates.length)
}
