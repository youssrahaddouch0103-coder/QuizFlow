import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './auth/AuthContext'
import './index.css'
import { office } from './lib/embed'
import { isTeamsStageRoute, TEAMS_STAGE_BASE } from './integrations/teams/teamsRoutes'
import { initTheme } from './lib/theme'
import { PageLoader } from './components/ui'
import { isMeetRoute } from './integrations/meet/meetRoutes'

const MeetApp = lazy(() => import('./integrations/meet/MeetApp'))
const pathname = window.location.pathname

initTheme()
if (/^\/office(?:\/|$)/.test(pathname)) void office()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isMeetRoute(pathname) ? (
      <Suspense fallback={<PageLoader />}>
        <MeetApp />
      </Suspense>
    ) : (
      <BrowserRouter basename={isTeamsStageRoute(pathname) ? TEAMS_STAGE_BASE : undefined}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    )}
  </StrictMode>,
)
