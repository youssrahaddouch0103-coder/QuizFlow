import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canRememberOfficeSession, officeSession } from '../../auth/officeSession'
import { ErrorAlert } from '../../components/ui'
import { errorMessage } from '../../lib/uiErrors'
import { t } from '../../lib/i18n'

export default function OfficeEmailLogin() {
  const { completeGoogleLogin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      completeGoogleLogin(await officeSession.login(email, password, remember && canRememberOfficeSession()))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack office-email-form" onSubmit={submit} aria-busy={busy}>
      <ErrorAlert message={error} />
      <div className="field">
        <label htmlFor="office-email">{t("Email")}</label>
        <input id="office-email" className="input" type="email" autoComplete="email" required
          value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="office-password">{t("Mot de passe")}</label>
        <input id="office-password" className="input" type="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      {canRememberOfficeSession() && (
        <label className="row small office-remember">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          {t("Rester connecté sur ce PC pendant 14 jours")}
        </label>
      )}
      <button className="btn btn-primary" disabled={busy}>{busy ? t("Connexion…") : t("Se connecter dans PowerPoint")}</button>
      <Link className="small" to="/forgot-password">{t("Mot de passe oublié ?")}</Link>
    </form>
  )
}
