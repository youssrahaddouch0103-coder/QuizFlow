import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { Activity, SessionSummary } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { officeSession } from '../../auth/officeSession'
import { CornerTools } from '../../components/LanguageMenu'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import { hasPowerPointHostHint } from '../../lib/embed'
import ActivityPicker from './ActivityPicker'
import { observePowerPoint } from '../../lib/officePowerPoint'
import { readContentSlide, saveSlideActivity, type SlideActivity } from '../../lib/officeActivity'
import OfficeGoogleLogin from './OfficeGoogleLogin'
import OfficeEmailLogin from './OfficeEmailLogin'
import './Embed.css'
import { t } from '../../lib/i18n'

type ContentSlide = Awaited<ReturnType<typeof readContentSlide>>
type OfficeReturn = { linked: SlideActivity; savedToSlide: boolean }

/**
 * Complément PowerPoint (inséré dans une diapositive).
 * En préparation : on choisit l'activité liée à la diapositive (enregistrée dans le fichier .pptx).
 * Pendant le diaporama : un clic sur « Lancer » ouvre l'écran de la session dans la diapositive.
 */
export default function OfficePage() {
  const { teacher, loading, logout } = useAuth()
  const navigate = useNavigate()
  const returned = useLocation().state as OfficeReturn | null
  const [slide, setSlide] = useState<ContentSlide>()
  const [previewLink, setPreviewLink] = useState<SlideActivity | null>(returned?.linked ?? null)
  const [activeSessions, setActiveSessions] = useState<SessionSummary[]>([])
  const requestSequence = useRef(0)
  const [choosing, setChoosing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const refresh = useCallback(async () => {
    const sequence = ++requestSequence.current
    const current = await readContentSlide()
    if (sequence === requestSequence.current) setSlide(current)
  }, [])

  // Activité préparée depuis le panneau pour CETTE diapositive : on la relie tout de suite,
  // sans demander de clic « Confirmer ». (Une diapositive dupliquée demande toujours confirmation.)
  const autoLinked = useRef<string | null>(null)
  useEffect(() => {
    const proposal = slide?.proposal
    if (!teacher || !slide?.sdk || proposal?.state !== 'pending' || autoLinked.current === proposal.activityId) return
    autoLinked.current = proposal.activityId
    void (async () => {
      try {
        const activity = await api.getActivity(proposal.activityId)
        const saved = await saveSlideActivity({ id: activity.id, title: activity.title || t("Sans titre") }, slide.selected)
        if (saved) await refresh()
        else setError(t("PowerPoint n’a pas enregistré la liaison. Cliquez sur « Confirmer la liaison »."))
      } catch (err) {
        setError(errorMessage(err))
      }
    })()
  }, [teacher, slide, refresh])

  useEffect(() => {
    const update = () => void refresh().catch(() => {
      setError(t("QuizFlow ne peut pas lire la liaison de cette diapositive."))
      setSlide({ sdk: null, view: 'unknown', selected: null, proposal: null, activity: null })
    })
    update()
    const stop = observePowerPoint(update)
    return () => {
      requestSequence.current = requestSequence.current + 1
      stop()
    }
  }, [refresh])

  if (loading || !slide) return <PageLoader />

  const { sdk, view, proposal } = slide
  const linked = sdk ? slide.activity : previewLink
  const canEdit = view !== 'read'

  if (!teacher) {
    return (
      <main className="embed">
        <div className="embed-card">
          <div className="brand">
            <Logo size={34} /> QuizFlow
          </div>
          <h1 className="embed-title">{t("Préparer un quiz")}</h1>
          <p>{t("Connectez-vous ici pour retrouver vos quiz et sondages. Vous pourrez les lancer depuis la diapositive.")}</p>
          <OfficeEmailLogin />
          <details className="office-alternative">
            <summary>{t("Autre option : se connecter avec Google")}</summary>
            <OfficeGoogleLogin officeUi={sdk?.context.ui} />
          </details>
        </div>
      </main>
    )
  }

  const link = async (id: string) => {
    if (busyId || !canEdit) return
    setError(null)
    setBusyId(id)
    try {
      const activity = await api.getActivity(id)
      if (activity.status !== 'PRETE') throw new Error(t("Cette activité doit être prête avant de l’associer."))
      const value = { id: activity.id, title: activity.title || t("Sans titre") }
      if (sdk) {
        const saved = await saveSlideActivity(value, slide.selected)
        if (!saved) throw new Error(t("PowerPoint n’a pas enregistré la liaison. Vérifiez la sélection et réessayez."))
        await refresh()
        if (returned) navigate('/office', { replace: true })
      } else {
        setPreviewLink(value)
      }
      setActiveSessions([])
      setChoosing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const launch = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      // Une session déjà ouverte pour cette activité (préparée depuis QuizFlow, par exemple) est reprise.
      const existing = (await api.listSessions('active')).filter((session) => session.activityId === id)
      setActiveSessions(existing)
      const session = existing[0] ?? (await api.launchSession(id))
      navigate(`/office/sessions/${session.id}/live`)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function signOut() {
    setSigningOut(true)
    setError(null)
    try {
      await officeSession.logout()
      logout()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <main className="embed">
      {canEdit && <CornerTools />}
      <div className="embed-card">
        <div className="brand">
          <Logo size={34} /> QuizFlow
        </div>
        <ErrorAlert message={error ?? (hasPowerPointHostHint && !sdk
          ? t("QuizFlow ne peut pas accéder à la présentation. Vous pouvez lancer le quiz ici, mais le lien ne sera pas conservé dans le fichier.")
          : sdk && returned && !returned.savedToSlide
            ? t("PowerPoint n’a pas pu enregistrer le quiz dans cette présentation.")
            : null)} />
        {proposal && !choosing ? (
          <>
            <h1 className="embed-title">{proposal.state === 'copied' ? t("Diapositive dupliquée") : t("Activité préparée")}</h1>
            <p>{proposal.state === 'copied'
              ? t("Confirmez l’activité de cette copie ou choisissez-en une autre.")
              : t("Confirmez l’activité préparée dans le panneau QuizFlow.")}</p>
            <button className="btn btn-primary" type="button" disabled={!!busyId} onClick={() => void link(proposal.activityId)}>
              {proposal.state === 'copied' ? t("Conserver cette activité") : t("Confirmer la liaison")}
            </button>
            <button className="btn btn-ghost btn-sm" type="button" disabled={!!busyId} onClick={() => setChoosing(true)}>
              {t("Choisir une autre activité")}
            </button>
          </>
        ) : linked && !choosing ? (
          <>
            <h1 className="embed-title">{linked.title}</h1>
            <button type="button" className="btn btn-primary btn-lg" disabled={!!busyId} onClick={() => launch(linked.id)}>
              {busyId ? t("Lancement…") : t("Lancer la session")}
            </button>
            {activeSessions.filter((session) => session.activityId === linked.id).map((session) => (
              <Link key={session.id} className="btn btn-outline" to={`/office/sessions/${session.id}/live`}>{t("Reprendre")}{' '}{session.code}</Link>
            ))}
            {canEdit && (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChoosing(true)}>{t("Changer d’activité")}</button>
                <Link className="btn btn-outline" to="/office/activities/new?type=QUIZ">{t("Créer un autre quiz")}</Link>
                {sdk && <p className="muted small">{t("Enregistrez la présentation pour retrouver cette activité à la prochaine ouverture.")}</p>}
              </>
            )}
          </>
        ) : canEdit ? (
          <>
            <h1 className="embed-title">{t("Activité de cette diapositive")}</h1>
            {sdk && returned && !returned.savedToSlide && (
              <button type="button" className="btn btn-outline" disabled={!!busyId} onClick={() => void link(returned.linked.id)}>{t("Réessayer la liaison")}</button>
            )}
            <Link className="btn btn-primary" to="/office/activities/new?type=QUIZ">{t("Créer un quiz")}</Link>
            <Link className="btn btn-outline" to="/office/activities/new?type=SONDAGE">{t("Créer un sondage")}</Link>
            <h2 className="embed-subtitle">{t("Activités existantes")}</h2>
            <ActivityPicker action={t("Choisir")} busyId={busyId} onPick={(activity: Activity) => void link(activity.id)} emptyMessage={t("Aucune activité prête. Créez un quiz dans cette diapositive pour commencer.")} />
            {!sdk && !hasPowerPointHostHint && <p className="muted small">{t("Hors de PowerPoint, le choix n’est pas enregistré.")}</p>}
          </>
        ) : <p>{t("Associez une activité en mode édition.")}</p>}
        {canEdit && <button className="btn btn-ghost btn-sm" type="button" disabled={signingOut} onClick={() => void signOut()}>{t("Se déconnecter")}</button>}
      </div>
    </main>
  )
}
