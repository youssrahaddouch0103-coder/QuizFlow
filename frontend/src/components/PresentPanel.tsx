import { BarChart3, Trophy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/api'
import { saveBlob } from '../api/client'
import type { Activity, TeacherSessionView } from '../api/types'
import { t } from '../lib/i18n'
import type { PresentApp, PresentRequest } from '../lib/present'
import { errorMessage } from '../lib/uiErrors'
import AppLogo, { type AppId } from './AppLogo'
import { Spinner } from './ui'
import { INTEGRATION_APPS } from '../lib/integrationCatalog'
import './PresentPanel.css'

/** Application Teams QuizFlow (identifiant de microsoft/teams/manifest.template.json). */
const TEAMS_APP_LINK = 'https://teams.microsoft.com/l/app/04378981-9d77-4965-b54a-2a7a17c85f7a'

const APPS: { id: PresentApp; logo: AppId; name: string }[] = [
  { id: 'ppt', logo: 'powerpoint', name: 'PowerPoint' },
  { id: 'teams', logo: 'teams', name: 'Microsoft Teams' },
  { id: 'meet', logo: 'meet', name: 'Google Meet' },
]

type Done = { kind: 'deck'; file: string; session?: TeacherSessionView } | { kind: 'session'; session: TeacherSessionView }

/**
 * « Présenter dans … » : choisir une activité puis, en un clic, générer la présentation PowerPoint
 * ou préparer la session et ouvrir Teams / Google Meet.
 */
export default function PresentPanel({ request, onClose }: {
  request: PresentRequest | null
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [app, setApp] = useState<PresentApp>('ppt')
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [selected, setSelected] = useState<string>('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const [copied, setCopied] = useState(false)
  const [opts, setOpts] = useState({
    titleSlide: true,
    liveSlide: true,
    joinSlide: false,
    questionSlides: false,
    resultsSlide: false,
    endSlide: true,
    speakerNotes: true,
    prepareSession: false,
  })
  const dialog = useRef<HTMLDivElement>(null)
  const open = request !== null

  // À chaque ouverture : application demandée, liste des activités prêtes, activité présélectionnée.
  useEffect(() => {
    if (!request) return
    setApp(request.app)
    setDone(null)
    setError(null)
    setCopied(false)
    setQuery('')
    setActivities(null)
    let active = true
    api
      .listActivities('PRETE')
      .then((list) => {
        if (!active) return
        setActivities(list)
        const wanted = request.activityId && list.some((a) => a.id === request.activityId) ? request.activityId : list[0]?.id
        setSelected(wanted ?? '')
      })
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
  }, [request])

  useEffect(() => {
    if (!open) return
    dialog.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onClose])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (activities ?? []).filter((a) => !q || (a.title ?? '').toLowerCase().includes(q))
  }, [activities, query])

  if (!request) return null

  const activity = activities?.find((a) => a.id === selected) ?? null
  const appInfo = APPS.find((a) => a.id === app)!
  const joinLink = (code: string) => `${window.location.origin}/join/${code}`
  const invitation = (s: TeacherSessionView) =>
    t('Participez à « {title} » sur QuizFlow : ouvrez {link} (code {code}).', { title: s.activityTitle, link: joinLink(s.code), code: s.code })

  // Une session déjà ouverte pour cette activité est réutilisée (Teams et Meet la retrouvent aussi).
  const prepare = async (activityId: string) => {
    const active = await api.listSessions('active')
    const existing = active.find((item) => item.activityId === activityId)
    return existing ? api.getSession(existing.id) : api.launchSession(activityId)
  }

  const generateDeck = async () => {
    if (!activity) return
    setBusy(true)
    setError(null)
    try {
      const session = opts.prepareSession && !opts.liveSlide ? await prepare(activity.id) : undefined
      const full = await api.getActivity(activity.id)
      const { buildDeck, deckFileName } = await import('../lib/deck/buildDeck')
      const blob = await buildDeck(full, { ...opts, sessionCode: session?.code })
      const file = deckFileName(full)
      saveBlob(blob, file)
      setDone({ kind: 'deck', file, session })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const launchIn = async () => {
    if (!activity) return
    // L'onglet s'ouvre tout de suite (sinon le navigateur le bloque), puis reçoit l'adresse.
    const tab = window.open('', '_blank')
    setBusy(true)
    setError(null)
    try {
      const session = await prepare(activity.id)
      const url =
        app === 'teams'
          ? `https://teams.microsoft.com/l/meeting/new?subject=${encodeURIComponent(session.activityTitle)}&content=${encodeURIComponent(invitation(session))}`
          : 'https://meet.google.com/new'
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener')
      setDone({ kind: 'session', session })
    } catch (e) {
      tab?.close()
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const copyInvitation = async (s: TeacherSessionView) => {
    try {
      await navigator.clipboard.writeText(invitation(s))
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const goLive = (s: TeacherSessionView) => {
    onClose()
    navigate(`/sessions/${s.id}/live`)
  }

  const session = done?.session

  return (
    <div className="present-layer">
      <button type="button" className="present-backdrop" aria-label={t('Fermer')} tabIndex={-1} onClick={() => !busy && onClose()} />
      <div ref={dialog} className="present-sheet" role="dialog" aria-modal="true" aria-labelledby="present-title" tabIndex={-1}>
        <header className="present-head">
          <span className="present-head__logo">
            <AppLogo app={appInfo.logo} name={appInfo.name} size={34} decorative />
          </span>
          <h2 id="present-title">{t('Présenter dans {app}', { app: appInfo.name })}</h2>
          <button type="button" className="present-close" onClick={onClose} disabled={busy} aria-label={t('Fermer')}>
            ×
          </button>
        </header>

        <div className="present-apps" role="tablist" aria-label={t('Application')}>
          {APPS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={a.id === app}
              className={a.id === app ? 'is-on' : ''}
              disabled={busy}
              onClick={() => {
                setApp(a.id)
                setDone(null)
                setError(null)
              }}
            >
              <AppLogo app={a.logo} name={a.name} size={20} decorative />
              {a.id === 'teams' ? 'Teams' : a.id === 'meet' ? 'Meet' : a.name}
            </button>
          ))}
        </div>

        <div className="present-body">
          {INTEGRATION_APPS.includes(app === 'ppt' ? 'powerpoint' : app) && <Link className="present-install-guide" to={`/tools/${app === 'ppt' ? 'powerpoint' : app}`} onClick={onClose}>{t('Guide d’installation')}</Link>}
          <section className="present-step">
            <h3>
              <b>1</b> {t('Choisissez l’activité')}
            </h3>
            {activities === null && !error && (
              <p className="present-muted">
                <Spinner /> {t('Chargement…')}
              </p>
            )}
            {activities && activities.length === 0 && (
              <p className="present-muted">{t('Aucune activité prête. Terminez et enregistrez une activité pour la présenter.')}</p>
            )}
            {activities && activities.length > 6 && (
              <input className="input present-search" placeholder={t('Rechercher par titre')} value={query} onChange={(e) => setQuery(e.target.value)} />
            )}
            {activities && activities.length > 0 && (
              <div className="present-list" role="radiogroup" aria-label={t('Activité')}>
                {visible.map((a) => (
                  <label key={a.id} className={`present-item ${a.id === selected ? 'is-on' : ''}`}>
                    <input type="radio" name="present-activity" checked={a.id === selected} onChange={() => setSelected(a.id)} disabled={busy} />
                    <span className="present-item__icon" aria-hidden="true">
                      {a.type === 'QUIZ' ? <Trophy size={16} /> : <BarChart3 size={16} />}
                    </span>
                    <span className="present-item__text">
                      <strong>{a.title || t('Sans titre')}</strong>
                      <small>
                        {a.type === 'QUIZ' ? t('Quiz') : t('Sondage')} · {a.questionCount > 1 ? t('{n} questions', { n: a.questionCount }) : t('{n} question', { n: a.questionCount })}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="present-step">
            <h3>
              <b>2</b> {app === 'ppt' ? t('Contenu de la présentation') : t('Ce qui va se passer')}
            </h3>
            {app === 'ppt' ? (
              <div className="present-options">
                <label className="present-check present-check--live">
                  <input
                    type="checkbox"
                    checked={opts.liveSlide}
                    disabled={busy}
                    onChange={(e) => {
                      const live = e.target.checked
                      // Sans complément, les diapositives fixes remplacent la diapositive en direct.
                      setOpts({ ...opts, liveSlide: live, joinSlide: !live, questionSlides: !live, resultsSlide: !live })
                    }}
                  />
                  <span>
                    {t('Diapositive QuizFlow en direct')}
                    <small>{t('Le complément QuizFlow est déjà placé et relié à l’activité : pendant le diaporama, il affiche le code, les questions, les votes et le podium. Nécessite le complément installé dans PowerPoint.')}</small>
                  </span>
                </label>
                {([
                  ['titleSlide', 'Diapositive de titre'],
                  ['endSlide', 'Diapositive « Merci »'],
                  ['speakerNotes', 'Bonnes réponses dans les notes du présentateur'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="present-check">
                    <input type="checkbox" checked={opts[key]} disabled={busy} onChange={(e) => setOpts({ ...opts, [key]: e.target.checked })} />
                    {t(label)}
                  </label>
                ))}
                <p className="present-sub">{opts.liveSlide ? t('Diapositives fixes en plus (support, impression)') : t('Diapositives fixes')}</p>
                {([
                  ['joinSlide', 'Diapositive « Rejoindre » avec QR code'],
                  ['questionSlides', 'Une diapositive par question'],
                  ['resultsSlide', 'Diapositive podium / résultats'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="present-check">
                    <input type="checkbox" checked={opts[key]} disabled={busy} onChange={(e) => setOpts({ ...opts, [key]: e.target.checked })} />
                    {t(label)}
                  </label>
                ))}
                {!opts.liveSlide && <label className="present-check present-check--accent">
                  <input type="checkbox" checked={opts.prepareSession} disabled={busy} onChange={(e) => setOpts({ ...opts, prepareSession: e.target.checked })} />
                  <span>
                    {t('Préparer la session maintenant')}
                    <small>{t('Le code et le QR code de la session sont imprimés sur les diapositives.')}</small>
                  </span>
                </label>}
                <div className="present-preview" aria-hidden="true">
                  {opts.titleSlide && <i className="is-navy" />}
                  {opts.joinSlide && <i className="is-qr" />}
                  {opts.liveSlide && <i className="is-live" />}
                  {opts.questionSlides &&
                    Array.from({ length: Math.min(activity?.questionCount ?? 3, 6) }, (_, i) => (
                      <i key={i} className="is-question" style={{ animationDelay: `${i * 0.05}s` }} />
                    ))}
                  {opts.resultsSlide && <i className="is-podium" />}
                  {opts.endSlide && <i className="is-navy" />}
                </div>
              </div>
            ) : (
              <ol className="present-flow">
                <li>{t('QuizFlow prépare la session (code et QR code).')}</li>
                <li>
                  {app === 'teams'
                    ? t('Teams s’ouvre pour planifier la réunion, avec le lien pour rejoindre déjà dans l’invitation.')
                    : t('Une nouvelle réunion Google Meet s’ouvre dans un onglet.')}
                </li>
                <li>
                  {app === 'teams'
                    ? t('Pendant la réunion, ajoutez l’application QuizFlow pour afficher l’activité à tous.')
                    : t('Dans Meet, collez l’invitation dans le chat, puis « Présenter » → « Un onglet » → l’onglet QuizFlow de la session en direct.')}
                </li>
              </ol>
            )}
          </section>

          {error && <p className="alert alert-error present-alert">{error}</p>}

          {done && (
            <div className="present-done" role="status">
              <span className="present-done__check" aria-hidden="true">
                ✓
              </span>
              <div>
                {done.kind === 'deck' ? (
                  <>
                    <strong>{t('Présentation prête !')}</strong>
                    <p>{t('« {file} » est dans vos téléchargements : ouvrez-le avec PowerPoint.', { file: done.file })}</p>
                  </>
                ) : (
                  <>
                    <strong>{t('Session prête : code {code}', { code: done.session.code })}</strong>
                    <p>{app === 'teams' ? t('Teams s’est ouvert dans un nouvel onglet.') : t('Google Meet s’est ouvert dans un nouvel onglet. Copiez l’invitation dans le chat, ouvrez la session en direct ici, puis partagez cet onglet dans Meet.')}</p>
                  </>
                )}
                {session && (
                  <div className="present-done__actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => goLive(session)}>
                      {t('Ouvrir la session en direct')}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => copyInvitation(session)}>
                      {copied ? t('Invitation copiée ✓') : t('Copier l’invitation')}
                    </button>
                    {done.kind === 'session' && app === 'teams' && (
                      <a className="btn btn-outline btn-sm" href={TEAMS_APP_LINK} target="_blank" rel="noopener noreferrer">
                        {t('Ouvrir QuizFlow dans Teams')}
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="present-foot">
          {app === 'ppt' ? (
            <button type="button" className="btn present-go" disabled={busy || !activity} onClick={generateDeck}>
              {busy ? (
                <>
                  <Spinner /> {t('Génération…')}
                </>
              ) : (
                t('Générer la présentation')
              )}
            </button>
          ) : (
            <button type="button" className="btn present-go" disabled={busy || !activity} onClick={launchIn}>
              {busy ? (
                <>
                  <Spinner /> {t('Préparation…')}
                </>
              ) : app === 'teams' ? (
                t('Préparer et ouvrir Teams')
              ) : (
                t('Préparer et ouvrir Meet')
              )}
            </button>
          )}
        </footer>
        {activities && activities.length === 0 && (
          <Link className="present-create" to="/activities/new?type=QUIZ" onClick={onClose}>
            {t('+ Créer une activité')}
          </Link>
        )}
      </div>
    </div>
  )
}
