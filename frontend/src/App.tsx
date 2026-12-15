import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import TeacherLayout from './components/TeacherLayout'
import LandingPage from './pages/LandingPage'
import JoinPage from './pages/student/JoinPage'
import PlayPage from './pages/student/PlayPage'
import ActivityEditorPage from './pages/teacher/ActivityEditorPage'
import { LoginPage, RegisterPage } from './pages/teacher/AuthPages'
import PasswordResetPage from './pages/teacher/PasswordResetPage'
import DashboardPage from './pages/teacher/DashboardPage'
import HistoryPage from './pages/teacher/HistoryPage'
import SettingsPage from './pages/teacher/SettingsPage'
import LiveSessionPage from './pages/teacher/LiveSessionPage'
import ResultsPage from './pages/teacher/ResultsPage'
import { useAuth } from './auth/AuthContext'
import { PageLoader } from './components/ui'
import { INTEGRATION_APPS } from './lib/integrationCatalog'
import { isTeamsStageRoute } from './integrations/teams/teamsRoutes'

// Pages pour PowerPoint et Teams : chargées seulement quand on les ouvre.
const PowerPointPane = lazy(() => import('./pages/embed/powerpoint/PowerPointPane'))
const IntegrationGuidePage = lazy(() => import('./pages/integrations/IntegrationGuidePage'))
const OfficePage = lazy(() => import('./pages/embed/OfficePage'))
const OfficeGooglePage = lazy(() => import('./pages/embed/OfficeGooglePage'))
const TeamsPage = lazy(() => import('./pages/embed/TeamsPage'))
const TeamsConfigPage = lazy(() => import('./pages/embed/TeamsConfigPage'))
const TeamsHost = lazy(() => import('./integrations/teams/TeamsHost'))
const TeamsStage = lazy(() => import('./integrations/teams/TeamsStage'))
const TeamsInformationPage = lazy(() => import('./integrations/teams/TeamsInformationPage'))

function RequireTeacher({ children, loginPath = '/login' }: { children: React.ReactNode; loginPath?: string }) {
  const { teacher, loading } = useAuth()
  if (loading) return <PageLoader />
  return teacher ? <>{children}</> : <Navigate to={loginPath} replace />
}

export default function App() {
  if (isTeamsStageRoute(window.location.pathname)) {
    return <Suspense fallback={<PageLoader />}><TeamsStage /></Suspense>
  }

  return (
    <Routes>
      {/* Page d'accueil publique */}
      <Route path="/" element={<LandingPage />} />

      {/* Étudiants (sans compte) */}
      <Route path="/join" element={<JoinPage />} />
      <Route path="/join/:code" element={<JoinPage />} />
      <Route path="/play/:code" element={<PlayPage />} />

      {/* Enseignants */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<PasswordResetPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/sessions/:id/live"
        element={
          <RequireTeacher>
            <LiveSessionPage />
          </RequireTeacher>
        }
      />
      <Route element={<TeacherLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        {INTEGRATION_APPS.map(app => <Route key={app} path={`/tools/${app}`} element={<Suspense fallback={<PageLoader />}><IntegrationGuidePage key={app} app={app} /></Suspense>} />)}
        <Route path="/activities/new" element={<ActivityEditorPage />} />
        <Route path="/activities/:id/edit" element={<ActivityEditorPage />} />
        <Route path="/sessions/:id/results" element={<ResultsPage />} />
      </Route>


      {INTEGRATION_APPS.map(app => <Route key={app} path={`/integrations/${app}`} element={<div className="integration-guide--public"><Suspense fallback={<PageLoader />}><IntegrationGuidePage key={app} app={app} /></Suspense></div>} />)}

      {/* Microsoft : compléments PowerPoint et application Teams */}
      <Route path="/office/panel" element={<Suspense fallback={<PageLoader />}><PowerPointPane /></Suspense>} />
      <Route path="/office/panel/register" element={<RegisterPage inPane />} />
      <Route path="/office/panel/forgot-password" element={<PasswordResetPage inPane />} />
      <Route path="/office/panel/activities/new" element={<RequireTeacher loginPath="/office/panel"><ActivityEditorPage inPane /></RequireTeacher>} />
      <Route path="/office/panel/activities/:id/edit" element={<RequireTeacher loginPath="/office/panel"><ActivityEditorPage inPane /></RequireTeacher>} />
      <Route path="/office/panel/sessions/:id/live" element={<RequireTeacher loginPath="/office/panel"><LiveSessionPage inPane /></RequireTeacher>} />
      <Route path="/office" element={<Suspense fallback={<PageLoader />}><OfficePage /></Suspense>} />
      <Route path="/office/activities/new" element={<RequireTeacher loginPath="/office"><ActivityEditorPage inOffice /></RequireTeacher>} />
      <Route path="/office/activities/:id/edit" element={<RequireTeacher loginPath="/office"><ActivityEditorPage inOffice /></RequireTeacher>} />
      <Route path="/office/sessions/:id/live" element={<RequireTeacher loginPath="/office"><LiveSessionPage inOffice /></RequireTeacher>} />
      <Route path="/office/sessions/:id/results" element={<RequireTeacher loginPath="/office"><ResultsPage inOffice /></RequireTeacher>} />
      <Route path="/office/connexion" element={<Suspense fallback={<PageLoader />}><OfficeGooglePage /></Suspense>} />
      <Route path="/teams" element={<Suspense fallback={<PageLoader />}><TeamsPage /></Suspense>} />
      <Route path="/teams/config" element={<Suspense fallback={<PageLoader />}><TeamsConfigPage /></Suspense>} />
      <Route path="/teams/privacy" element={<Suspense fallback={<PageLoader />}><TeamsInformationPage type="privacy" /></Suspense>} />
      <Route path="/teams/terms" element={<Suspense fallback={<PageLoader />}><TeamsInformationPage type="terms" /></Suspense>} />
      <Route path="/teams/activities/new" element={<Suspense fallback={<PageLoader />}><TeamsHost><RequireTeacher loginPath="/teams"><ActivityEditorPage panePath="/teams" /></RequireTeacher></TeamsHost></Suspense>} />
      <Route path="/teams/activities/:id/edit" element={<Suspense fallback={<PageLoader />}><TeamsHost><RequireTeacher loginPath="/teams"><ActivityEditorPage panePath="/teams" /></RequireTeacher></TeamsHost></Suspense>} />
      <Route path="/teams/sessions/:id/live" element={<Suspense fallback={<PageLoader />}><TeamsHost><RequireTeacher loginPath="/teams"><LiveSessionPage panePath="/teams" /></RequireTeacher></TeamsHost></Suspense>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
