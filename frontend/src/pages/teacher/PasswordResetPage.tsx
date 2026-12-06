import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../../api/client'
import { errorMessage } from '../../lib/uiErrors'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert, Logo } from '../../components/ui'
import AuthPageLayout from './AuthPageLayout'
import PasswordInput from './PasswordInput'
import './AuthPages.css'
import { t } from '../../lib/i18n'

export default function PasswordResetPage({ inPane = false }: { inPane?: boolean }) {
  const { logout } = useAuth()
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function sendCode() {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      await request<void>('/api/auth/password/forgot', {
        method: 'POST', body: { email: email.trim() }, auth: false,
      })
      setCode('')
      setStep('reset')
      setNotice(t("Si un compte est associé à cette adresse, vous recevrez un code par email. Le dernier code reçu est valable 10 minutes."))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === 'email') {
      await sendCode()
      return
    }
    if (step !== 'reset' || busy) return
    if (password !== confirmation) {
      setError(t("Les deux mots de passe doivent être identiques."))
      return
    }

    setBusy(true)
    setError(null)
    try {
      await request<void>('/api/auth/password/reset', {
        method: 'POST', body: { email: email.trim(), code, password }, auth: false,
      })
      logout()
      setPassword('')
      setConfirmation('')
      setCode('')
      setStep('done')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const title = step === 'email' ? t("Mot de passe oublié") :
    step === 'reset' ? t("Choisissez un nouveau mot de passe") : t("Mot de passe modifié")

  return (
    <AuthPageLayout mode="login">
      <form className="card auth-card stack qf-auth__form" onSubmit={submit} aria-busy={busy}>
        <div className="brand"><Logo size={36} /> QuizFlow</div>
        <h1>{title}</h1>
        <div className="qf-auth__feedback" aria-live="polite" aria-atomic="true">
          <ErrorAlert message={error} />
        </div>
        {step === 'email' && (
          <div className="field">
            <label htmlFor="reset-email">{t("Adresse email du compte")}</label>
            <input id="reset-email" className="input" type="email" autoComplete="email"
              maxLength={255} required disabled={busy} value={email} onChange={e => setEmail(e.target.value)} />
          </div>
        )}
        {step === 'reset' && (
          <>
            <p className="muted small" role="status">{notice}</p>
            <div className="field">
              <label htmlFor="reset-code">{t("Code à 6 chiffres")}</label>
              <input id="reset-code" className="input" inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9]{6}" maxLength={6} required disabled={busy} value={code}
                onChange={e => setCode(e.target.value.replace(/[^0-9]/g, ''))} />
            </div>
            <div className="field">
              <label htmlFor="new-password">{t("Nouveau mot de passe (8 caractères minimum)")}</label>
              <PasswordInput id="new-password" className="input" autoComplete="new-password"
                minLength={8} maxLength={100} required disabled={busy} value={password}
                onChange={e => setPassword(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="confirm-password">{t("Confirmez le nouveau mot de passe")}</label>
              <PasswordInput id="confirm-password" className="input" autoComplete="new-password"
                minLength={8} maxLength={100} required disabled={busy} value={confirmation}
                onChange={e => setConfirmation(e.target.value)} />
            </div>
          </>
        )}
        {step !== 'done' && (
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? t("Veuillez patienter…") : step === 'email' ? t("Envoyer un code") : t("Changer mon mot de passe")}
          </button>
        )}
        {step === 'reset' && (
          <>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void sendCode()}>
              {t("Demander un nouveau code")}
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => {
              setCode('')
              setPassword('')
              setConfirmation('')
              setError(null)
              setStep('email')
            }}>{t("Modifier l’adresse email")}</button>
          </>
        )}
        {step === 'done' && <p role="status">{t("Vous pouvez vous connecter avec votre nouveau mot de passe.")}</p>}
        <Link to={inPane ? '/office/panel' : '/login'}>{step === 'done' ? t("Se connecter") : t("Retour à la connexion")}</Link>
      </form>
    </AuthPageLayout>
  )
}
