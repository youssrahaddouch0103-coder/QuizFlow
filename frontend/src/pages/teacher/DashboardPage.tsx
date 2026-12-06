import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { Activity, ActivityStatus, SessionSummary } from '../../api/types'
import { ErrorAlert, PageLoader, StateBadge } from '../../components/ui'
import ActivityCard from './ActivityCard'
import ActivitySymbol from '../../components/ActivitySymbol'
import MicrosoftTutorial from '../../components/MicrosoftTutorial'
import DashboardEmptyState from './DashboardEmptyState'
import { uiText } from '../../lib/uiText'
import './DashboardPage.css'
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
  const [tutorial, setTutorial] = useState(false)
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
      <header className="card dashboard-heading">
        <h1 className="dashboard-title">{t("Mes activités")}</h1>
        <div className="dashboard-create">
          <Link to="/activities/new?type=QUIZ" className="dashboard-create-link">
            <span className="dashboard-create-icon" aria-hidden="true">
              <ActivitySymbol kind="quiz" />
            </span>
            <span className="dashboard-create-copy"><strong>{t("Nouveau quiz")}</strong><small>{uiText.activity.quizHint}</small></span>
            <span className="dashboard-create-arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/activities/new?type=SONDAGE" className="dashboard-create-link">
            <span className="dashboard-create-icon dashboard-create-icon--poll" aria-hidden="true">
              <ActivitySymbol kind="poll" />
            </span>
            <span className="dashboard-create-copy"><strong>{t("Nouveau sondage")}</strong><small>{uiText.activity.pollHint}</small></span>
            <span className="dashboard-create-arrow" aria-hidden="true">→</span>
          </Link>
          <button type="button" className="dashboard-ms-btn" onClick={() => setTutorial(true)}>
            <span className="mt-app mt-app--ppt" aria-hidden="true">P</span>
            <span className="mt-app mt-app--teams" aria-hidden="true">T</span>
            {t("PowerPoint et Teams")}
          </button>
        </div>
      </header>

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

      {activeSessions.length > 0 && (
        <div className="card stack dashboard-sessions">
          <h2>{activeSessions.length === 1 ? t("Session en cours") : t("Sessions en cours")}</h2>
          {activeSessions.map((s) => (
            <div key={s.id} className="row">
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
        </div>
      )}

      {activities && activities.length > 0 && (
        <section className="card dashboard-toolbar" aria-label={t("Rechercher et filtrer les activités")}>
          <div className="dashboard-toolbar-fields">
            <label className="dashboard-search">
              {t("Rechercher par titre")}
              <input className="input" type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder={t("Ex. Réunion d’équipe")} />
            </label>
            <label>
              {t("Trier par")}
              <select className="select" value={sort} onChange={(event) => setSort(event.currentTarget.value === 'title' ? 'title' : 'recent')}>
                <option value="recent">{t("Dernière modification")}</option>
                <option value="title">{t("Titre (A à Z)")}</option>
              </select>
            </label>
          </div>
          <div className="dashboard-toolbar-bottom">
            <div className="tabs dashboard-filters" role="group" aria-label={t("Filtrer les activités")}>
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
            <p className="muted small dashboard-result-count" role="status">
              {visible.length} {visible.length === 1 ? t("activité affichée") : t("activités affichées")}
            </p>
          </div>
        </section>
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
        <div className="grid dashboard-grid">
          {visible.map((a) => {
            const busy = busyId !== null || loading
            return (
              <ActivityCard key={a.id} activity={a}>
                {a.status === 'PRETE' && (
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => launch(a)}>
                    {t("Lancer")}
                  </button>
                )}
                {!a.locked && a.status !== 'ARCHIVEE' && (
                  <Link className="btn btn-outline btn-sm" to={`/activities/${a.id}/edit`}>
                    {t("Modifier")}
                  </Link>
                )}
                {a.status === 'ARCHIVEE' && (
                  <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(a.id, () => api.restoreActivity(a.id), t("Activité restaurée."))}>
                    {t("Restaurer")}
                  </button>
                )}
                <details className="dashboard-card-more">
                  <summary className="btn btn-ghost btn-sm" aria-label={`Autres actions pour ${a.title || t("Sans titre")}`}>{t("Autres actions")}</summary>
                  <div className="dashboard-card-options">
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
        </div>
      )}
      <MicrosoftTutorial open={tutorial} onClose={() => setTutorial(false)} />
    </div>
  )
}
