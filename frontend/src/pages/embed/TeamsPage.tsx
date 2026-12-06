import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../../api/api'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/uiErrors'
import type { Activity, SessionSummary } from '../../api/types'
import TeamsHost from '../../integrations/teams/TeamsHost'
import { teamsAdapter } from '../../integrations/teams/teamsAdapter'
import { publicJoinUrl, TEAMS_STAGE_BASE } from '../../integrations/teams/teamsRoutes'
import { statusLabel, typeLabel } from '../../lib/format'
import '../../integrations/teams/TeamsPane.css'
import './Embed.css'
import { t } from '../../lib/i18n'

function TeamsWorkspace() {
  const { teacher, loading, login, logout } = useAuth()
  const { state } = useLocation()
  const savedActivityId = (state as { previewId?: string } | null)?.previewId
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [activities, setActivities] = useState<Activity[]>()
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [session, setSession] = useState<SessionSummary>()
  const [error, setError] = useState<string | null>(null)
  const [publicOrigin, setPublicOrigin] = useState(window.location.origin)
  const [canShare, setCanShare] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [sharedCode, setSharedCode] = useState<string>()
  const actionPending = useRef(false)

  async function perform(id: string, action: () => Promise<void>) {
    if (actionPending.current) return
    actionPending.current = true
    setBusy(id)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : errorMessage(cause))
    } finally {
      actionPending.current = false
      setBusy(null)
    }
  }

  useEffect(() => {
    if (!teacher) return
    let current = true
    void api.listActivities().then(list => {
      if (current) setActivities(list)
    }).catch(cause => { if (current) { setActivities([]); setError(errorMessage(cause)) } })
    void api.listSessions('active').then(list => {
      if (current) setSessions(list)
    }).catch(cause => { if (current) setError(errorMessage(cause)) })
    void api.publicConfig().then(config => {
      if (current) setPublicOrigin(config.publicUrl || window.location.origin)
    }).catch(() => undefined)
    return () => { current = false }
  }, [teacher])

  useEffect(() => {
    if (!session) return
    let current = true
    void teamsAdapter.getCapabilities()
      .then(result => {
        if (!current) return
        setCanShare(result.shareToStage)
        setShareError(result.shareToStage ? null : t("Le partage sur la scène dépend de votre rôle et de la réunion Teams."))
      })
      .catch(cause => {
        if (!current) return
        setCanShare(false)
        setShareError(cause instanceof Error ? cause.message : errorMessage(cause))
      })
    return () => { current = false }
  }, [session])

  function openSession(value: SessionSummary) {
    setCanShare(false)
    setShareError(null)
    setSession(value)
  }

  function signIn(event: FormEvent) {
    event.preventDefault()
    void perform('login', async () => {
      await teamsAdapter.authenticate(() => login(email.trim(), password))
      setPassword('')
    })
  }

  function launch(id: string) {
    void perform(id, async () => {
      const active = await api.listSessions('active')
      const existing = active.find(item => item.activityId === id)
      if (existing) {
        setSessions(active)
        openSession(existing)
        return
      }
      const created = await api.launchSession(id)
      setSessions([created, ...active])
      openSession(created)
    })
  }

  function signOut() {
    logout()
    setActivities(undefined)
    setSessions([])
    setSession(undefined)
    setSharedCode(undefined)
  }

  if (loading) return <PageLoader />
  const participationCode = code.trim().toUpperCase()
  const publicLink = session ? publicJoinUrl(publicOrigin, window.location.origin, session.code) : undefined

  return (
    <main className="embed embed--panel">
      <div className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        <ErrorAlert message={error} />
        {!teacher ? (
          <>
            <h1 className="embed-title">{t("Participer")}</h1>
            <form className="stack" onSubmit={event => {
              event.preventDefault()
              if (/^[A-Z0-9]{6}$/.test(participationCode)) window.location.assign(TEAMS_STAGE_BASE + '/join/' + participationCode)
            }}>
              <label htmlFor="teams-code">{t("Code de la session")}</label>
              <input id="teams-code" className="input embed-code" maxLength={6} autoComplete="off" value={code} onChange={event => setCode(event.target.value)} />
              <button className="btn btn-primary" disabled={!/^[A-Z0-9]{6}$/.test(participationCode)}>{t("Rejoindre")}</button>
            </form>
            <details className="office-alternative">
              <summary>{t("Animer une session")}</summary>
              <form className="stack office-email-form" onSubmit={signIn}>
                <label htmlFor="teams-email">{t("E-mail QuizFlow")}</label>
                <input id="teams-email" className="input" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
                <label htmlFor="teams-password">{t("Mot de passe")}</label>
                <input id="teams-password" className="input" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
                <button type="submit" className="btn btn-primary" disabled={!!busy}>{t("Se connecter")}</button>
              </form>
            </details>
          </>
        ) : session && publicLink ? (
          <>
            <h1 className="embed-title">{session.activityTitle}</h1>
            <p aria-label={t("Code de participation")} className="embed-big-code">{session.code}</p>
            <QRCodeSVG value={publicLink} size={136} title={t("QR code de participation")} />
            <a className="btn btn-outline" href={publicLink} target="_blank" rel="noreferrer">{t("Ouvrir le lien de participation")}</a>
            <ErrorAlert message={shareError} />
            <button type="button" className="btn btn-primary" disabled={!canShare || !!busy} onClick={() => {
              void perform('share', async () => {
                await teamsAdapter.shareSession({ code: session.code })
                setSharedCode(session.code)
              })
            }}>{busy === 'share' ? t("Partage en cours…") : t("Partager sur la scène")}</button>
            {sharedCode === session.code && <p role="status">{t("Demande de partage acceptée par Teams.")}</p>}
            <Link className="btn btn-outline" to={'/teams/sessions/' + session.id + '/live'}>{t("Piloter la session")}</Link>
            <button className="btn btn-ghost" type="button" onClick={() => setSession(undefined)}>{t("Retour aux activités")}</button>
          </>
        ) : (
          <>
            <h1 className="embed-title">{t("Mes activités")}</h1>
            <Link className="btn btn-primary" to="/teams/activities/new?type=QUIZ">{t("Créer un quiz")}</Link>
            <Link className="btn btn-outline" to="/teams/activities/new?type=SONDAGE">{t("Créer un sondage")}</Link>
            {sessions.length > 0 && (
              <>
                <h2 className="embed-subtitle">{t("Sessions en cours")}</h2>
                <ul className="embed-list">
                  {sessions.map(value => <li key={value.id}>
                    <span><strong>{value.activityTitle}</strong><small>{value.code}</small></span>
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => openSession(value)}>{t("Reprendre")}</button>
                  </li>)}
                </ul>
              </>
            )}
            {!activities ? <PageLoader /> : activities.length === 0 ? (
              <p>{t("Aucune activité. Créez votre premier quiz ou sondage.")}</p>
            ) : (
              <ul className="embed-list teams-activities">
                {activities.map(activity => (
                  <li key={activity.id}>
                    <div className="teams-activity__heading">
                      <strong>{activity.title || t("Sans titre")}</strong>
                      <small className="muted">{typeLabel[activity.type]} · {statusLabel[activity.status]}</small>
                      {activity.id === savedActivityId && <small role="status">{t("Activité enregistrée")}</small>}
                    </div>
                    <div className="teams-activity__actions">
                      <Link className="btn btn-outline btn-sm" to={'/teams/activities/' + activity.id + '/edit'}>
                        {activity.status === 'ARCHIVEE' ? t("Consulter") : t("Modifier")}
                      </Link>
                      {activity.status === 'PRETE' && (
                        <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => launch(activity.id)}>
                          {busy === activity.id ? t("Ouverture…") : t("Lancer")}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {teacher && <button className="btn btn-ghost btn-sm" type="button" disabled={!!busy} onClick={signOut}>{t("Se déconnecter")}</button>}
      </div>
    </main>
  )
}

export default function TeamsPage() {
  return <TeamsHost><TeamsWorkspace /></TeamsHost>
}
