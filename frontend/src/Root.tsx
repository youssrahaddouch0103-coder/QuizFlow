import { lazy, Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './auth/AuthContext'
import { PageLoader } from './components/ui'
import { isMeetRoute } from './integrations/meet/meetRoutes'
import { isTeamsStageRoute, TEAMS_STAGE_BASE } from './integrations/teams/teamsRoutes'
import { useLang } from './lib/i18n'

const MeetApp = lazy(() => import('./integrations/meet/MeetApp'))

/** Racine redessinée quand la langue change : tous les textes t('…') se mettent à jour. */
export default function Root() {
  useLang()
  const pathname = window.location.pathname
  return isMeetRoute(pathname) ? (
    <Suspense fallback={<PageLoader />}>
      <MeetApp />
    </Suspense>
  ) : (
    <BrowserRouter basename={isTeamsStageRoute(pathname) ? TEAMS_STAGE_BASE : undefined}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  )
}
