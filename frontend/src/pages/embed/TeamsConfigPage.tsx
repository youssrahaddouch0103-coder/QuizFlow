import { useEffect, useState } from 'react'
import { ErrorAlert, Logo } from '../../components/ui'
import { teamsAdapter } from '../../integrations/teams/teamsAdapter'
import './Embed.css'
import { t } from '../../lib/i18n'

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
          ? <ErrorAlert message={t("Cette page se configure depuis Microsoft Teams.")} />
          : <p role="status">{state === 'ready'
            ? t("Cliquez sur « Enregistrer » pour ajouter QuizFlow à la réunion.")
            : state === 'saved' ? t("QuizFlow est ajouté à la réunion.") : t("Connexion à Teams…")}</p>}
      </div>
    </main>
  )
}
