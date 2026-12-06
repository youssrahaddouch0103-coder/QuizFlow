import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../../api/api'
import type { SessionSummary } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/uiErrors'
import ActivityPicker from '../../pages/embed/ActivityPicker'
import type { IntegrationAdapter } from '../IntegrationAdapter'
import { t } from '../../lib/i18n'

export default function MeetPanel({ adapter }: { adapter: IntegrationAdapter }) {
  const { teacher, loading, login, logout } = useAuth()
  const [session, setSession] = useState<SessionSummary | null>(null)
  const [activeSessions, setActiveSessions] = useState<SessionSummary[]>([])
  const [sharedCode, setSharedCode] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pending = useRef(false)

  useEffect(() => {
    if (!teacher) return
    let current = true
    void api.listSessions('active').then(sessions => {
      if (current) setActiveSessions(sessions)
    }).catch(cause => {
      if (current) setError(errorMessage(cause))
    })
    return () => { current = false }
  }, [teacher])

  async function run(key: string, action: () => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setBusy(key)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : errorMessage(cause))
    } finally {
      pending.current = false
      setBusy(null)
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    void run('login', async () => {
      await adapter.authenticate(() => login(String(data.get('email') ?? '').trim(), String(data.get('password') ?? '')))
      form.reset()
    })
  }

  function launch(id: string) {
    void run(id, async () => {
      const active = await api.listSessions('active')
      const existing = active.find(item => item.activityId === id)
      const selected = existing ?? await api.launchSession(id)
      setActiveSessions(existing ? active : [selected, ...active])
      setSession(selected)
    })
  }

  if (loading) return <PageLoader />
  const joinUrl = session ? new URL('/join/' + session.code, window.location.origin).href : ''
  return (
    <main className="embed embed--panel">
      <div className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        <ErrorAlert message={error} />
        {!teacher ? (
          <>
            <h1 className="embed-title">{t("Animer dans Google Meet")}</h1>
            <form className="stack office-email-form" onSubmit={signIn}>
              <label htmlFor="meet-email">{t("E-mail QuizFlow")}</label>
              <input id="meet-email" name="email" className="input" type="email" autoComplete="username" required />
              <label htmlFor="meet-password">{t("Mot de passe")}</label>
              <input id="meet-password" name="password" className="input" type="password" autoComplete="current-password" required />
              <button className="btn btn-primary" type="submit" disabled={!!busy}>{busy ? t("Connexion…") : t("Se connecter")}</button>
            </form>
          </>
        ) : session ? (
          <>
            <h1 className="embed-title">{session.activityTitle}</h1>
            <p aria-label={t("Code de participation")} className="embed-big-code">{session.code}</p>
            <QRCodeSVG value={joinUrl} size={136} title={t("QR code de participation")} />
            <a className="btn btn-outline" href={joinUrl} target="_blank" rel="noreferrer">{t("Ouvrir le lien de participation")}</a>
            <button className="btn btn-primary" type="button" disabled={!!busy} onClick={() => {
              void run('share', async () => {
                await adapter.shareSession({ code: session.code })
                setSharedCode(session.code)
              })
            }}>{busy === 'share' ? t("Partage…") : t("Partager sur la scène Meet")}</button>
            {sharedCode === session.code && <p role="status">{t("Scène ouverte dans Google Meet.")}</p>}
            <Link className="btn btn-outline" to={'/panel/sessions/' + session.id + '/live'}>{t("Piloter la session")}</Link>
            <button className="btn btn-ghost" type="button" onClick={() => setSession(null)}>{t("Retour aux activités")}</button>
          </>
        ) : (
          <>
            <h1 className="embed-title">{t("Mes activités")}</h1>
            <Link className="btn btn-primary" to="/panel/activities/new?type=QUIZ">{t("Créer un quiz")}</Link>
            <Link className="btn btn-outline" to="/panel/activities/new?type=SONDAGE">{t("Créer un sondage")}</Link>
            {activeSessions.length > 0 && (
              <>
                <h2 className="embed-subtitle">{t("Sessions en cours")}</h2>
                <ul className="embed-list">
                  {activeSessions.map(item => <li key={item.id}>
                    <span><strong>{item.activityTitle}</strong><small>{item.code}</small></span>
                    <button className="btn btn-outline btn-sm" type="button" disabled={!!busy} onClick={() => setSession(item)}>{t("Reprendre")}</button>
                  </li>)}
                </ul>
              </>
            )}
            <ActivityPicker action={t("Lancer")} busyId={busy} onPick={activity => launch(activity.id)} />
          </>
        )}
        {teacher && <button className="btn btn-ghost btn-sm" type="button" disabled={!!busy} onClick={() => {
          setSession(null)
          setSharedCode(null)
          setActiveSessions([])
          logout()
        }}>{t("Se déconnecter")}</button>}
      </div>
    </main>
  )
}
