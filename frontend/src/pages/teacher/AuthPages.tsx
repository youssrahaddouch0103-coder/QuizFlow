import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { errorMessage } from '../../lib/uiErrors'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert, Logo } from '../../components/ui'
import AuthPageLayout from './AuthPageLayout'
import AuthField from './AuthField'
import PasswordInput from './PasswordInput'
import './AuthPages.css'
import { readPending, storePending } from '../../auth/pendingRegistration'
import EmailVerificationForm from './EmailVerificationForm'
import GoogleAuthButton from './GoogleAuthButton'
import { t } from '../../lib/i18n'

/** Page où revenir après la connexion (?next=/office par exemple). Seulement une adresse de QuizFlow. */
function nextPage(): string {
  const next = new URLSearchParams(window.location.search).get('next')
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}

export function LoginPage() {
  const { teacher, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (teacher) return <Navigate to={nextPage()} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email, password)
      navigate(nextPage())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthPageLayout mode="login">
      <form className="card auth-card stack qf-auth__form" onSubmit={submit} aria-busy={busy}>
        <div className="brand">
          <Logo size={36} /> QuizFlow
        </div>
        <h1>{t("Connexion")}</h1>
        <div className="qf-auth__feedback" aria-live="polite" aria-atomic="true">
          <ErrorAlert message={error} />
        </div>
        <AuthField icon="email">
          <label htmlFor="email">{t("Email")}</label>
          <input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </AuthField>
        <AuthField icon="lock">
          <label htmlFor="password">{t("Mot de passe")}</label>
          <PasswordInput id="password" className="input" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </AuthField>
        <Link className="small" to="/forgot-password">{t("Mot de passe oublié ?")}</Link>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? t("Connexion…") : t("Se connecter")}
        </button>
        {nextPage() === '/office' ? (
          <Link className="btn btn-outline btn-block" to="/office">{t("Utiliser Google dans PowerPoint")}</Link>
        ) : <GoogleAuthButton disabled={busy} />}
        <p className="muted small" style={{ textAlign: 'center' }}>
          {t("Pas encore de compte ?")}{' '}<Link to="/register">{t("Créer un compte")}</Link>
          <br />
          {t("Vous avez un code ?")}{' '}<Link to="/join">{t("Rejoindre une session")}</Link>
        </p>
      </form>
    </AuthPageLayout>
  )
}

export function RegisterPage({ inPane = false }: { inPane?: boolean }) {
  const { teacher, register } = useAuth()
  const [pending, setPending] = useState(readPending)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (teacher) return <Navigate to={inPane ? '/office/panel' : '/dashboard'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const name = displayName.trim()
    if (!name) {
      setError(t("Saisissez votre nom complet."))
      return
    }
    if (password !== confirmation) {
      setError(t("Les deux mots de passe ne correspondent pas."))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await register(email.trim(), password, name)
      setPassword('')
      setConfirmation('')
      setPending(response)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (pending) return <EmailVerificationForm pending={pending} onUpdate={setPending} onRestart={() => { storePending(null); setPending(null) }} />

  return (
    <AuthPageLayout mode="register">
      <form className="card auth-card stack qf-auth__form" onSubmit={submit} aria-busy={busy}>
        <div className="brand">
          <Logo size={36} /> QuizFlow
        </div>
        <h1>{t("Créer un compte")}</h1>
        <div className="qf-auth__feedback" aria-live="polite" aria-atomic="true">
          <ErrorAlert message={error} />
        </div>
        <AuthField icon="user">
          <label htmlFor="name">{t("Nom complet")}</label>
          <input id="name" className="input" required maxLength={100} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </AuthField>
        <AuthField icon="email">
          <label htmlFor="email">{t("Email")}</label>
          <input id="email" className="input" type="email" required maxLength={255} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </AuthField>
        <AuthField icon="lock">
          <label htmlFor="password">{t("Mot de passe (8 caractères minimum)")}</label>
          <PasswordInput id="password" className="input" required minLength={8} maxLength={100} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </AuthField>
        <AuthField icon="lock">
          <label htmlFor="password-confirmation">{t("Confirmer le mot de passe")}</label>
          <PasswordInput id="password-confirmation" className="input" required minLength={8} maxLength={100} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        </AuthField>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? t("Création…") : t("Créer mon compte")}
        </button>
        <GoogleAuthButton disabled={busy} />
        <p className="muted small" style={{ textAlign: 'center' }}>
          {t("Déjà inscrit ?")}{' '}<Link to={inPane ? '/office/panel' : '/login'}>{t("Se connecter")}</Link>
        </p>
      </form>
    </AuthPageLayout>
  )
}
