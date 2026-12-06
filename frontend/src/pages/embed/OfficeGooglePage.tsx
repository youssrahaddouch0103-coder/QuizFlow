import { useEffect, useState } from 'react'
import { Logo } from '../../components/ui'
import AuthPageLayout from '../teacher/AuthPageLayout'
import GoogleAuthButton, { type PowerPointCode } from '../teacher/GoogleAuthButton'
import { t } from '../../lib/i18n'

export default function OfficeGooglePage() {
  const [result, setResult] = useState<PowerPointCode | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (!result) return
    const timer = window.setTimeout(() => {
      setResult(null)
      setExpired(true)
    }, result.expiresInSeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [result])

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <AuthPageLayout mode="login">
      <div className="card stack qf-auth__form">
        <div className="brand"><Logo size={36} /> QuizFlow</div>
        <h1>{t("Connexion à PowerPoint")}</h1>
        {result ? (
          <>
            <p>{t("Copiez ce code et collez-le dans la diapositive QuizFlow qui a ouvert cette page.")}</p>
            <label htmlFor="office-transfer-code">{t("Code à usage unique")}</label>
            <input className="input" id="office-transfer-code" readOnly value={result.code} onFocus={(e) => e.target.select()} />
            <button className="btn btn-primary" type="button" onClick={() => void copy(result.code)}>{t("Copier le code")}</button>
            <p className="muted small" aria-live="polite">
              {copyState === 'copied' ? t("Code copié. Retournez dans PowerPoint.") :
                copyState === 'failed' ? t("Sélectionnez et copiez le code manuellement.") : t("Le code expire au bout de deux minutes. Ne le partagez pas.")}
            </p>
          </>
        ) : (
          <>
            <p>{expired ? t("Le code a expiré. Reconnectez-vous pour en obtenir un autre.") :
              t("Connectez-vous avec Google pour obtenir un code à coller dans votre diapositive QuizFlow.")}</p>
            <GoogleAuthButton disabled={false} onPowerPointCode={(response) => {
              setCopyState('idle')
              setExpired(false)
              setResult(response)
            }} />
          </>
        )}
      </div>
    </AuthPageLayout>
  )
}
