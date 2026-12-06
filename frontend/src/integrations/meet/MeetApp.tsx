import { useEffect, useState, type ReactNode } from 'react'
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '../../auth/AuthContext'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import JoinPage from '../../pages/student/JoinPage'
import PlayPage from '../../pages/student/PlayPage'
import ActivityEditorPage from '../../pages/teacher/ActivityEditorPage'
import LiveSessionPage from '../../pages/teacher/LiveSessionPage'
import { createMeetAdapter } from './meetAdapter'
import { readMeetEntry } from './meetRoutes'
import MeetPanel from './MeetPanel'
import '../../pages/embed/Embed.css'
import { t } from '../../lib/i18n'

const adapter = createMeetAdapter(import.meta.env.VITE_GOOGLE_MEET_PROJECT_NUMBER)
const PANEL = '/panel'

function MeetCard({ children }: { children: ReactNode }) {
  return (
    <main className="embed embed--panel">
      <div className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        {children}
      </div>
    </main>
  )
}

function AnimateurRoute({ children }: { children: ReactNode }) {
  const { teacher, loading } = useAuth()
  if (loading) return <PageLoader />
  return teacher ? children : <Navigate to={PANEL} replace />
}

export default function MeetApp() {
  const [entry] = useState(() => readMeetEntry(window.location.pathname))
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ ready: boolean; error?: string }>({ ready: false })

  useEffect(() => {
    if (!entry || window.parent === window) return
    let active = true
    void adapter.initialize().then(context => {
      if (!active) return
      setState(context.surface === entry.surface
        ? { ready: true }
        : { ready: false, error: t("Cette page ne correspond pas au panneau ou à la scène Google Meet.") })
    }).catch(error => {
      if (active) setState({ ready: false, error: error instanceof Error ? error.message : t("Connexion à Google Meet impossible.") })
    })
    return () => { active = false }
  }, [attempt, entry])

  if (!entry || window.parent === window) {
    return <MeetCard><p>{t("Ouvrez QuizFlow depuis Activités dans Google Meet.")}</p></MeetCard>
  }
  if (state.error) {
    return <MeetCard><ErrorAlert message={state.error} /><button className="btn btn-outline" type="button" onClick={() => {
      setState({ ready: false })
      setAttempt(value => value + 1)
    }}>{t("Réessayer")}</button></MeetCard>
  }
  if (!state.ready) return <PageLoader />

  // La navigation interne garde l’URL de l’iframe et les paramètres du SDK.
  if (entry.surface === 'participant') {
    const joinPath = '/join/' + entry.code
    return (
      <MemoryRouter initialEntries={[joinPath]}>
        <Routes>
          <Route path="/join/:code" element={<JoinPage />} />
          <Route path="/play/:code" element={<PlayPage />} />
          <Route path="*" element={<Navigate to={joinPath} replace />} />
        </Routes>
      </MemoryRouter>
    )
  }

  return (
    <MemoryRouter initialEntries={[PANEL]}>
      <AuthProvider>
        <Routes>
          <Route path={PANEL} element={<MeetPanel adapter={adapter} />} />
          <Route path={PANEL + '/activities/new'} element={<AnimateurRoute><ActivityEditorPage panePath={PANEL} /></AnimateurRoute>} />
          <Route path={PANEL + '/activities/:id/edit'} element={<AnimateurRoute><ActivityEditorPage panePath={PANEL} /></AnimateurRoute>} />
          <Route path={PANEL + '/sessions/:id/live'} element={<AnimateurRoute><LiveSessionPage panePath={PANEL} /></AnimateurRoute>} />
          <Route path="*" element={<Navigate to={PANEL} replace />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}
