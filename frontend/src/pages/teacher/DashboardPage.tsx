import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/api'
import AppLogo from '../../components/AppLogo'
import { requestPresent } from '../../lib/present'
import { errorMessage } from '../../lib/uiErrors'
import type { Activity, ActivityStatus, SessionSummary } from '../../api/types'
import { ErrorAlert, PageLoader, StateBadge } from '../../components/ui'
import ActivityCard from './ActivityCard'
import ActivitySymbol from '../../components/ActivitySymbol'
import DashboardEmptyState from './DashboardEmptyState'
import { uiText } from '../../lib/uiText'
import './DashboardPage.css'
import './DashboardList.css'
import { t, translated } from '../../lib/i18n'

type Filter = 'ALL' | ActivityStatus
type Sort = 'recent' | 'title'

const FILTERS: { key: Filter; label: string }[] = translated([
  { key: 'ALL', label: 'Toutes' },
  { key: 'PRETE', label: 'Prêtes' },
  { key: 'BROUILLON', label: 'Brouillons' },
  { key: 'ARCHIVEE', label: 'Archivées' },
])

const titleOrder = new Intl.Collator('fr', { sensitivity: 'base', numeric: true })
const searchKey = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export default function DashboardPage() {
  const navigate = useNavigate()
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [activeSessions, setActiveSessions] = useState<SessionSummary[]>([])
  const [filter, setFilter] = useState<Filter>('ALL')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const [acts, sessions] = await Promise.all([api.listActivities(), api.listSessions('active')])
      setActivities(acts)
      setActiveSessions(sessions)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  // Menu « ⋯ » : il se ferme dès qu'on clique ailleurs (ou avec Échap), et un seul reste ouvert à la fois.
  useEffect(() => {
    const openMenus = () => document.querySelectorAll<HTMLDetailsElement>('details.dashboard-card-more[open]')
    const onPointer = (e: PointerEvent) => {
      openMenus().forEach((menu) => {
        if (!menu.contains(e.target as Node)) menu.removeAttribute('open')
      })
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      openMenus().forEach((menu) => {
        menu.removeAttribute('open')
        menu.querySelector('summary')?.focus()
      })
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { ALL: 0, PRETE: 0, BROUILLON: 0, ARCHIVEE: 0 }
    for (const activity of activities ?? []) {
      result[activity.status] += 1
      if (activity.status !== 'ARCHIVEE') result.ALL += 1
    }
    return result
  }, [activities])

  const search = searchKey(query.trim())
  const visible = useMemo(() => {
    const matches = (activities ?? []).filter((activity) => {
      const inFilter = filter === 'ALL' ? activity.status !== 'ARCHIVEE' : activity.status === filter
      return inFilter && searchKey(activity.title || 'Sans titre').includes(search)
    })
    return matches.sort((a, b) => {
      const byTitle = titleOrder.compare(a.title || t("Sans titre"), b.title || t("Sans titre"))
      if (sort === 'title') return byTitle
      return ((Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)) || byTitle
    })
  }, [activities, filter, search, sort])

  const run = async (id: string, action: () => Promise<unknown>, confirmation: string) => {
    setBusyId(id)
    setError(null)
    setNotice('')
    try {
      await action()
      setNotice(confirmation)
      await load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const launch = async (a: Activity) => {
    setBusyId(a.id)
    setError(null)
    setNotice('')
    try {
      const session = await api.launchSession(a.id)
      navigate(`/sessions/${session.id}/live`)
    } catch (e) {
      setError(errorMessage(e))
      setBusyId(null)
    }
  }

  const remove = (a: Activity) => {
    if (!window.confirm(t('Supprimer définitivement « {title} » ?', { title: a.title || t('Sans titre') }))) return
    void run(a.id, () => api.deleteActivity(a.id), t("Activité supprimée."))
  }

  const onlyArchived = filter === 'ALL' && counts.ALL === 0 && counts.ARCHIVEE > 0

  return (
    <div className="stack dashboard-page">
      <h1 className="sr-only">{t("Mes activités")}</h1>

      {activeSessions.length > 0 && (
        <section className="dashboard-sessions" aria-label={activeSessions.length === 1 ? t("Session en cours") : t("Sessions en cours")}>
          <h2>{activeSessions.length === 1 ? t("Session en cours") : t("Sessions en cours")}</h2>
          {activeSessions.map((s) => (
            <div key={s.id} className="dashboard-session">
              <StateBadge state={s.state} />
              <strong>{s.activityTitle}</strong>
              <span className="muted">
                {t('code')} <strong>{s.code}</strong> · {t('{n} participant(s)', { n: s.participantCount })}
              </span>
              <span className="spacer" />
              <Link className="btn btn-primary btn-sm" to={`/sessions/${s.id}/live`}>
                {t("Reprendre")}
              </Link>
            </div>
          ))}
        </section>
      )}

      <div className="dashboard-top">
        <div className="dashboard-filters" role="group" aria-label={t("Filtrer les activités")}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              className={filter === f.key ? 'active' : ''}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className="dashboard-filter-count">{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <span className="spacer" />
        <CreateMenu />
      </div>

      <section className="dashboard-toolbar" aria-label={t("Rechercher et filtrer les activités")}>
        <label className="dashboard-search">
          <span className="sr-only">{t("Rechercher par titre")}</span>
          <input className="input" type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder={t("Rechercher par titre")} title={t("Ex. Réunion d’équipe")} />
          <svg className="dashboard-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        </label>
        <span className="spacer" />
        <label className="dashboard-sort">
          <span className="sr-only">{t("Trier par")}</span>
          <select className="select" value={sort} onChange={(event) => setSort(event.currentTarget.value === 'title' ? 'title' : 'recent')} aria-label={t("Trier par")}>
            <option value="recent">{t("Dernière modification")}</option>
            <option value="title">{t("Titre (A à Z)")}</option>
          </select>
        </label>
      </section>

      <div aria-live="assertive"><ErrorAlert message={error} /></div>
      <div role="status">{notice && <p className="dashboard-notice">{notice}</p>}</div>
      {loadError && (
        <div className="card stack dashboard-load-error">
          <p role="alert">{t("Impossible de charger vos activités. Vérifiez votre connexion, puis réessayez.")}</p>
          <button type="button" className="btn btn-outline" onClick={() => void load()} disabled={loading || busyId !== null}>
            {t("Réessayer")}
          </button>
        </div>
      )}

      {!activities && loading && <PageLoader />}
      {activities && visible.length === 0 && !loadError && (
        <DashboardEmptyState
          firstActivity={activities.length === 0}
          onlyArchived={onlyArchived}
          searching={counts[filter] > 0 && search !== ''}
          onChangeFilter={() => setFilter(onlyArchived ? 'ARCHIVEE' : 'ALL')}
          onClearSearch={() => setQuery('')}
        />
      )}
      {visible.length > 0 && (
        <div className="dashboard-list">
          <div className="dashboard-list__head" aria-hidden="true">
            <span />
            <span>{t("Activité")}</span>
            <span>{t("État")}</span>
            <span className="dashboard-list__actions-title">{t("Actions")}</span>
          </div>
          <ul>
            {visible.map((a) => {
              const busy = busyId !== null || loading
              return (
                <ActivityCard key={a.id} activity={a}>
                  {a.status === 'PRETE' && (
                    <button className="btn btn-sm dashboard-launch" disabled={busy} onClick={() => launch(a)}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>
                      {t("Lancer")}
                    </button>
                  )}
                  {!a.locked && a.status !== 'ARCHIVEE' && (
                    <Link className="btn btn-sm dashboard-edit" to={`/activities/${a.id}/edit`}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>
                      {t("Modifier")}
                    </Link>
                  )}
                  {a.status === 'ARCHIVEE' && (
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(a.id, () => api.restoreActivity(a.id), t("Activité restaurée."))}>
                      {t("Restaurer")}
                    </button>
                  )}
                  <details className="dashboard-card-more">
                    <summary className="dashboard-more-btn" aria-label={`${t("Autres actions")} : ${a.title || t("Sans titre")}`} title={t("Autres actions")}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
                    </summary>
                    <div className="dashboard-card-options">
                      {a.status === 'PRETE' && (
                        <>
                          {([['ppt', 'powerpoint', 'PowerPoint'], ['teams', 'teams', 'Teams'], ['meet', 'meet', 'Google Meet']] as const).map(([app, logo, name]) => (
                            <button key={app} className="btn btn-ghost btn-sm dashboard-present" onClick={(e) => {
                              e.currentTarget.closest('details')?.removeAttribute('open')
                              requestPresent({ app, activityId: a.id })
                            }}>
                              <AppLogo app={logo} name={name} size={16} decorative />
                              {app === 'ppt' ? t('Créer un PowerPoint interactif') : t('Présenter dans {app}', { app: name })}
                            </button>
                          ))}
                          <hr className="dashboard-card-options__sep" />
                        </>
                      )}
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(a.id, () => api.duplicateActivity(a.id), t("Activité dupliquée."))}>
                        {t("Dupliquer")}
                      </button>
                      {a.status === 'PRETE' && (
                        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(a.id, () => api.archiveActivity(a.id), t("Activité archivée."))}>
                          {t("Archiver")}
                        </button>
                      )}
                      {!a.locked && (
                        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => remove(a)}>
                          {t("Supprimer")}
                        </button>
                      )}
                    </div>
                  </details>
                </ActivityCard>
              )
            })}
          </ul>
        </div>
      )}
      {activities && activities.length > 0 && (
        <p className="muted small dashboard-result-count" role="status">
          {visible.length} {visible.length === 1 ? t("activité affichée") : t("activités affichées")}
        </p>
      )}
    </div>
  )
}

/** Bouton « + Créer » : nouveau quiz, sondage ou brainstorming (le tutoriel PowerPoint et Teams est dans le menu de gauche). */
function CreateMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="dashboard-create-menu" ref={root}>
      <button type="button" className="btn btn-primary dashboard-create-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true">+</span> {t("Créer")}
      </button>
      {open && (
        <div className="dashboard-create">
          <Link to="/activities/new?type=QUIZ" className="dashboard-create-link">
            <span className="dashboard-create-icon" aria-hidden="true">
              <ActivitySymbol kind="quiz" />
            </span>
            <span className="dashboard-create-copy"><strong>{t("Nouveau quiz")}</strong><small>{uiText.activity.quizHint}</small></span>
          </Link>
          <Link to="/activities/new?type=SONDAGE" className="dashboard-create-link">
            <span className="dashboard-create-icon dashboard-create-icon--poll" aria-hidden="true">
              <ActivitySymbol kind="poll" />
            </span>
            <span className="dashboard-create-copy"><strong>{t("Nouveau sondage")}</strong><small>{uiText.activity.pollHint}</small></span>
          </Link>
          <Link to="/activities/new?type=SONDAGE&preset=brainstorming" className="dashboard-create-link">
            <span className="dashboard-create-icon dashboard-create-icon--brainstorm" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
              </svg>
            </span>
            <span className="dashboard-create-copy"><strong>{t("Nouveau brainstorming")}</strong><small>{uiText.activity.brainstormHint}</small></span>
          </Link>
        </div>
      )}
    </div>
  )
}
