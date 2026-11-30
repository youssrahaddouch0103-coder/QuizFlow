import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { Activity } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { officeSession } from '../../auth/officeSession'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import { hasPowerPointHostHint, office } from '../../lib/embed'
import ActivityPicker from './ActivityPicker'
import { readSlideActivity, saveSlideActivity, type SlideActivity } from '../../lib/officeActivity'
import OfficeGoogleLogin from './OfficeGoogleLogin'
import OfficeEmailLogin from './OfficeEmailLogin'
import './Embed.css'

type Office = Awaited<ReturnType<typeof office>>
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
  const [sdk, setSdk] = useState<Office | undefined>(undefined)
  const [linked, setLinked] = useState<SlideActivity | null>(returned?.linked ?? null)
  const [choosing, setChoosing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    void office().then((o) => {
      setSdk(o)
    })
    if (!returned?.linked) void readSlideActivity().then(setLinked).catch(() => undefined)
  }, [returned])

  if (loading || sdk === undefined) return <PageLoader />

  if (!teacher) {
    return (
      <main className="embed">
        <div className="embed-card">
          <div className="brand">
            <Logo size={34} /> QuizFlow
          </div>
          <h1 className="embed-title">Préparer un quiz</h1>
          <p>Connectez-vous ici pour retrouver vos quiz et sondages. Vous pourrez les lancer depuis la diapositive.</p>
          <OfficeEmailLogin />
          <details className="office-alternative">
            <summary>Autre option : se connecter avec Google</summary>
            <OfficeGoogleLogin officeUi={sdk?.context.ui} />
          </details>
        </div>
      </main>
    )
  }

  const link = (a: Activity) => {
    setError(null)
    const value = { id: a.id, title: a.title || 'Sans titre' }
    setLinked(value)
    setChoosing(false)
    if (sdk) {
      void saveSlideActivity(value).then((ok) => {
        if (!ok) setError('Activité sélectionnée pour cette séance. PowerPoint n’a pas pu enregistrer le choix.')
      }).catch(() => setError('PowerPoint n’a pas pu enregistrer le choix.'))
    }
  }

  const launch = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      const session = await api.launchSession(id)
      navigate(`/office/sessions/${session.id}/live`)
    } catch (e) {
      setError(errorMessage(e))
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
      <div className="embed-card">
        <div className="brand">
          <Logo size={34} /> QuizFlow
        </div>
        <ErrorAlert message={error ?? (hasPowerPointHostHint && !sdk
          ? 'QuizFlow ne peut pas accéder à la présentation. Vous pouvez lancer le quiz ici, mais le lien ne sera pas conservé dans le fichier.'
          : sdk && returned && !returned.savedToSlide
            ? 'PowerPoint n’a pas pu enregistrer le quiz dans cette présentation.'
            : null)} />
        {linked && !choosing ? (
          <>
            <h1 className="embed-title">{linked.title}</h1>
            <button type="button" className="btn btn-primary btn-lg" disabled={!!busyId} onClick={() => launch(linked.id)}>
              {busyId ? 'Lancement…' : 'Lancer la session'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChoosing(true)}>
              Changer d’activité
            </button>
            <Link className="btn btn-outline" to="/office/activities/new?type=QUIZ">Créer un autre quiz</Link>
            {sdk && <p className="muted small">Enregistrez la présentation pour retrouver cette activité à la prochaine ouverture.</p>}
          </>
        ) : (
          <>
            <h1 className="embed-title">Activité de cette diapositive</h1>
            <Link className="btn btn-primary" to="/office/activities/new?type=QUIZ">Créer un quiz</Link>
            <Link className="btn btn-outline" to="/office/activities/new?type=SONDAGE">Créer un sondage</Link>
            <h2 className="embed-subtitle">Activités existantes</h2>
            <ActivityPicker action="Choisir" onPick={link} emptyMessage="Aucune activité prête. Créez un quiz dans cette diapositive pour commencer." />
            {!sdk && !hasPowerPointHostHint && <p className="muted small">Hors de PowerPoint, le choix n’est pas enregistré.</p>}
          </>
        )}
        <button className="btn btn-ghost btn-sm" type="button" disabled={signingOut} onClick={() => void signOut()}>Se déconnecter</button>
      </div>
    </main>
  )
}
