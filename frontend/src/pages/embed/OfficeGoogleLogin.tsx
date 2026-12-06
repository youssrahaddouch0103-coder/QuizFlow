import { useState, type FormEvent, type MouseEvent } from 'react'
import { canRememberOfficeSession, officeSession } from '../../auth/officeSession'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert } from '../../components/ui'
import { errorMessage } from '../../lib/uiErrors'
import { t } from '../../lib/i18n'

interface OfficeUi { openBrowserWindow?: (url: string) => void }

export default function OfficeGoogleLogin({ officeUi }: { officeUi?: OfficeUi }) {
  const { completeGoogleLogin } = useAuth()
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const browserUrl = new URL('/office/connexion', window.location.origin).href

  function openInBrowser(event: MouseEvent<HTMLAnchorElement>) {
    // Utilise le navigateur du système. Le code sera collé dans la diapositive.
    if (!officeUi?.openBrowserWindow) return
    try {
      officeUi.openBrowserWindow(browserUrl)
      event.preventDefault()
    } catch {
      // Le lien ordinaire reste disponible si cette version d’Office ne prend pas en charge l’API.
    }
  }

  async function redeem(event: FormEvent) {
    event.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true)
    setError(null)
    try {
      const response = await officeSession.google(code.trim(), remember && canRememberOfficeSession())
      setCode('')
      completeGoogleLogin(response)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={redeem} aria-busy={busy}>
      <a className="btn btn-outline" href={browserUrl} target="_blank" rel="noopener noreferrer" onClick={openInBrowser}>
        {t("Continuer avec Google dans le navigateur")}
      </a>
      <div className="field">
        <label htmlFor="office-google-code">{t("Code de connexion PowerPoint")}</label>
        <input id="office-google-code" className="input" value={code} onChange={(e) => setCode(e.target.value)}
          aria-describedby="office-code-help" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={64} required />
        <p id="office-code-help" className="muted small">{t("Après la connexion Google, collez ici le code affiché dans le navigateur.")}</p>
      </div>
      {canRememberOfficeSession() && (
        <label className="row small office-remember">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          {t("Rester connecté sur ce PC pendant 14 jours")}
        </label>
      )}
      <ErrorAlert message={error} />
      <button className="btn btn-outline" disabled={busy || !code.trim()}>
        {busy ? t("Connexion…") : t("Valider le code")}
      </button>
    </form>
  )
}
