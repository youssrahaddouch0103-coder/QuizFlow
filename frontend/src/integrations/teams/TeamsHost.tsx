import { useEffect, useState, type ReactNode } from 'react'
import { teamsAdapter } from './teamsAdapter'
import { ErrorAlert, Logo, PageLoader } from '../../components/ui'
import '../../pages/embed/Embed.css'
import { t } from '../../lib/i18n'

export default function TeamsHost({ children, audience = false }: { children: ReactNode; audience?: boolean }) {
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    if (window.parent === window && !window.opener) {
      setState('unavailable')
      return
    }
    void teamsAdapter.initialize()
      .then(context => {
        if (!active) return
        const allowed = context.surface === 'host' || (audience && context.surface === 'participant')
        setState(allowed ? 'ready' : 'unavailable')
      })
      .catch(() => { if (active) setState('unavailable') })
    return () => { active = false }
  }, [attempt, audience])

  if (state === 'loading') return <PageLoader />
  if (state === 'ready') return <>{children}</>
  return (
    <main className="embed embed--panel">
      <div className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        <ErrorAlert message={t("Ouvrez QuizFlow depuis le panneau ou la scène d’une réunion Microsoft Teams.")} />
        <button type="button" className="btn btn-outline" onClick={() => {
          setState('loading')
          setAttempt(value => value + 1)
        }}>{t("Réessayer")}</button>
        <a className="btn btn-primary" href={audience ? '/join' : '/'}>{t("Ouvrir QuizFlow")}</a>
      </div>
    </main>
  )
}
