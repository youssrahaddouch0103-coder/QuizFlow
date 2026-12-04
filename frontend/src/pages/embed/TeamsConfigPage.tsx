import { useEffect, useState } from 'react'
import { ErrorAlert, Logo } from '../../components/ui'
import { teamsAdapter } from '../../integrations/teams/teamsAdapter'
import './Embed.css'

export default function TeamsConfigPage() {
  const [state, setState] = useState<'loading' | 'ready' | 'saved' | 'error'>('loading')

  useEffect(() => {
    let active = true
    if (window.parent === window && !window.opener) {
      setState('error')
      return
    }
    void teamsAdapter.configureMeeting(() => { if (active) setState('saved') })
      .then(() => { if (active) setState('ready') })
      .catch(() => { if (active) setState('error') })
    return () => { active = false }
  }, [])

  return (
    <main className="embed embed--panel">
      <div className="embed-card">
        <div className="brand"><Logo size={30} /> QuizFlow</div>
        {state === 'error'
          ? <ErrorAlert message="Cette page se configure depuis Microsoft Teams." />
          : <p role="status">{state === 'ready'
            ? 'Cliquez sur « Enregistrer » pour ajouter QuizFlow à la réunion.'
            : state === 'saved' ? 'QuizFlow est ajouté à la réunion.' : 'Connexion à Teams…'}</p>}
      </div>
    </main>
  )
}
