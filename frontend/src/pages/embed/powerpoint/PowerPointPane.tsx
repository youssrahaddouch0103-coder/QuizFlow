import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../../api/api'
import type { Activity, ActivityStatus, SessionSummary } from '../../../api/types'
import { useAuth } from '../../../auth/AuthContext'
import { officeSession } from '../../../auth/officeSession'
import { ErrorAlert, Logo, PageLoader, StatusBadge } from '../../../components/ui'
import { office } from '../../../lib/embed'
import { kindLabel, typeLabel } from '../../../lib/format'
import { createLinkedSlide, observePowerPoint, readOfficeView, readSelectedSlide, supportsSlideLinks, writeSelectedSlideLink, type SelectedSlide } from '../../../lib/officePowerPoint'
import { errorMessage } from '../../../lib/uiErrors'
import OfficeEmailLogin from '../OfficeEmailLogin'
import OfficeGoogleLogin from '../OfficeGoogleLogin'
import '../Embed.css'
import './PowerPointPane.css'

type Host = { sdk: Awaited<ReturnType<typeof office>>; editing: boolean; capable: boolean; selected: SelectedSlide | null }

export default function PowerPointPane() {
  const { teacher, loading, logout } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const initial = state as { previewId?: string } | null
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [previewId, setPreviewId] = useState(initial?.previewId ?? '')
  const [filter, setFilter] = useState<ActivityStatus | ''>('')
  const [query, setQuery] = useState('')
  const [host, setHost] = useState<Host | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<SelectedSlide | 'delete' | null>(null)
  const [activeSessions, setActiveSessions] = useState<SessionSummary[]>([])
  const refreshSequence = useRef(0)

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current
    const [sdk, view, capable] = await Promise.all([office(), readOfficeView(), supportsSlideLinks()])
    const selected = view === 'edit' && capable ? await readSelectedSlide().catch(() => null) : null
    if (sequence === refreshSequence.current) setHost({ sdk, editing: view === 'edit', capable, selected })
  }, [])

  useEffect(() => {
    void refresh()
    const unobserve = observePowerPoint(() => void refresh())
    return () => {
      refreshSequence.current = refreshSequence.current + 1
      unobserve()
    }
  }, [refresh])

  useEffect(() => {
    if (!teacher) return
    let active = true
    void api.listActivities().then((items) => {
      if (active) setActivities(items)
    }).catch((err) => { if (active) setError(errorMessage(err)) })
    return () => { active = false }
  }, [teacher])

  async function action(work: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      await work()
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const preview = activities?.find((item) => item.id === previewId)
  const items = activities?.filter((item) =>
    (!filter || item.status === filter) &&
    (item.title ?? '').toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')),
  )
  const selected = host?.selected
  const editable = !!host?.editing && host.capable

  function select(id: string) {
    setPreviewId(id)
    setConfirm(null)
    setNotice('')
    setActiveSessions([])
  }

  function associate(activity: Activity, newSlide: boolean, target = selected) {
    void action(async () => {
      if (newSlide) await createLinkedSlide(activity.id)
      else {
        if (!target) throw new Error('Sélectionnez une seule diapositive.')
        await writeSelectedSlideLink(target, activity.id)
      }
      setConfirm(null)
      setNotice(newSlide
        ? 'Diapositive préparée en fin de présentation. Ajoutez le cadre QuizFlow depuis Compléments, puis confirmez la liaison dans le cadre.'
        : 'Association préparée. Ajoutez le cadre QuizFlow depuis Compléments si nécessaire, puis confirmez la liaison dans le cadre. Enregistrez la présentation.')
      await refresh()
    })
  }

  function duplicate(activity: Activity) {
    void action(async () => {
      const copy = await api.duplicateActivity(activity.id)
      setActivities((items) => [copy, ...(items ?? [])])
      select(copy.id)
      setNotice('Activité dupliquée.')
    })
  }

  function remove(activity: Activity) {
    void action(async () => {
      await api.deleteActivity(activity.id)
      setActivities((items) => items?.filter((item) => item.id !== activity.id) ?? [])
      select('')
      setNotice('Activité supprimée.')
    })
  }

  function openSession(activity: Activity) {
    void action(async () => {
      const existing = (await api.listSessions('active')).filter((session) => session.activityId === activity.id)
      setActiveSessions(existing)
      if (existing.length) return
      const session = await api.launchSession(activity.id)
      navigate(`/office/panel/sessions/${session.id}/live`)
    })
  }

  if (loading || !host) return <PageLoader />

  return (
    <main className="powerpoint-pane">
      <header className="powerpoint-pane__header">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        {teacher && <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => void action(async () => {
          await officeSession.logout()
          setActivities(null)
          select('')
          logout()
        })}>Déconnexion</button>}
      </header>
      <ErrorAlert message={error} />
      {!teacher ? (
        <div className="stack">
          <h1>Connexion</h1>
          <OfficeEmailLogin />
          <details className="office-alternative">
            <summary>Se connecter avec Google</summary>
            <OfficeGoogleLogin officeUi={host.sdk?.context.ui} />
          </details>
          <div className="powerpoint-pane__actions">
            <Link className="small" to="/office/panel/register">Créer un compte</Link>
            <Link className="small" to="/office/panel/forgot-password">Mot de passe oublié ?</Link>
          </div>
        </div>
      ) : (
        <>
          <section className="powerpoint-pane__section">
            <h1>Mes activités</h1>
            <div className="powerpoint-pane__actions">
              <Link className="btn btn-primary btn-sm" to="/office/panel/activities/new?type=QUIZ">Créer un quiz</Link>
              <Link className="btn btn-outline btn-sm" to="/office/panel/activities/new?type=SONDAGE">Créer un sondage</Link>
            </div>
            <div className="field">
              <label htmlFor="pane-search">Rechercher</label>
              <input className="input" id="pane-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pane-filter">Statut</label>
              <select className="input" id="pane-filter" value={filter} onChange={(event) => setFilter(event.target.value as ActivityStatus | '')}>
                <option value="">Toutes les activités</option>
                <option value="PRETE">Prêtes</option>
                <option value="BROUILLON">Brouillons</option>
                <option value="ARCHIVEE">Archivées</option>
              </select>
            </div>
            {items ? (
              items.length ? (
                <ul className="powerpoint-pane__list">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button type="button" aria-pressed={previewId === item.id} onClick={() => select(item.id)}>
                        <strong>{item.title || 'Sans titre'}</strong>
                        <span className="muted small">{typeLabel[item.type]} · {item.questions.length} question(s)</span>
                        <StatusBadge status={item.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">Aucune activité pour cette sélection.</p>
            ) : !error && <PageLoader />}
          </section>

          {!host.sdk && <p className="muted small">Ouvrez le panneau depuis le ruban PowerPoint pour associer une activité.</p>}
          {host.sdk && !host.capable && <p className="muted small">Cette version ne permet pas d’associer depuis le panneau. Ajoutez le cadre QuizFlow à la diapositive et choisissez-y l’activité.</p>}
          {preview && (
            <section className="powerpoint-pane__section" aria-label="Aperçu de l’activité">
              <h2>{preview.title || 'Sans titre'}</h2>
              {preview.description && <p>{preview.description}</p>}
              <details>
                <summary>Aperçu des questions</summary>
                <ol className="powerpoint-pane__questions">
                  {preview.questions.map((question) => (
                    <li key={question.id}>
                      <strong>{question.text || 'Question sans énoncé'}</strong>
                      <span className="small muted"> {kindLabel[question.kind ?? 'CHOIX']}</span>
                      {question.choices.length > 0 && <ul>{question.choices.map((choice) => <li key={choice.id}>{choice.label}</li>)}</ul>}
                    </li>
                  ))}
                </ol>
              </details>
              <div className="powerpoint-pane__actions">
                <Link className="btn btn-outline btn-sm" to={`/office/panel/activities/${preview.id}/edit`}>
                  {preview.locked || preview.status === 'ARCHIVEE' ? 'Consulter' : 'Modifier'}
                </Link>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => duplicate(preview)}>Dupliquer</button>
                {!preview.locked && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setConfirm('delete')}>Supprimer</button>}
              </div>
              {confirm === 'delete' && (
                <div className="powerpoint-pane__confirmation" role="group" aria-label="Confirmation de suppression">
                  <p>Supprimer cette activité ?</p>
                  <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => remove(preview)}>Confirmer la suppression</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Annuler</button>
                </div>
              )}
              {preview.status === 'PRETE' && (
                <>
                  <div className="powerpoint-pane__actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy || !editable || !selected} onClick={() =>
                      selected?.link && selected.link.activityId !== preview.id ? setConfirm(selected) : associate(preview, false)
                    }>Associer à la diapositive</button>
                    <button type="button" className="btn btn-outline btn-sm" disabled={busy || !editable} onClick={() => associate(preview, true)}>Créer une diapositive</button>
                    <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => openSession(preview)}>Lancer la session</button>
                  </div>
                  {activeSessions.length > 0 && (
                    <div className="stack" role="group" aria-label="Sessions en cours">
                      <p>Cette activité a déjà une session en cours.</p>
                      {activeSessions.map((session) => (
                        <Link key={session.id} className="btn btn-outline btn-sm" to={`/office/panel/sessions/${session.id}/live`}>Reprendre {session.code}</Link>
                      ))}
                    </div>
                  )}
                  {editable && !selected && <p className="small muted">Sélectionnez une seule diapositive pour l’associer.</p>}
                  {editable && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void refresh()}>Actualiser la sélection</button>}
                  {confirm && confirm !== 'delete' && (
                    <div className="powerpoint-pane__confirmation" role="group" aria-label="Confirmation du remplacement">
                      <p>Remplacer l’activité associée à cette diapositive ?</p>
                      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => associate(preview, false, confirm)}>Confirmer le remplacement</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Annuler</button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
          <p className="powerpoint-pane__notice" role="status">{busy ? 'Opération en cours…' : notice}</p>
        </>
      )}
    </main>
  )
}
