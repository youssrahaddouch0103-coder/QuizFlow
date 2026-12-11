import { useEffect, useRef, useState } from 'react'
import { ApiError, request } from '../../api/client'
import { errorMessage } from '../../lib/uiErrors'
import type { AuthResponse } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { ErrorAlert } from '../../components/ui'
import { t } from '../../lib/i18n'

type GoogleChallenge = { clientId: string; nonce: string }
export type PowerPointCode = { code: string; expiresInSeconds: number }

interface GoogleIdentity {
  initialize(options: {
    client_id: string
    nonce: string
    callback: (response: { credential: string }) => void
  }): void
  renderButton(element: HTMLElement, options: {
    theme: 'outline'
    size: 'medium'
    text: 'continue_with'
    locale: 'fr'
  }): void
}

const identity = () =>
  (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id

let scriptLoad: Promise<GoogleIdentity> | undefined

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/**
 * Le serveur peut être en train de redémarrer (après un « docker compose up ») : on réessaie quelques fois
 * avant d'afficher une erreur. Seules les erreurs passagères (réseau, 502, 503…) sont réessayées.
 */
async function withRetry<T>(call: () => Promise<T>, isActive: () => boolean, tries = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await call()
    } catch (e) {
      const transient = !(e instanceof ApiError) || e.status === 0 || e.status >= 500
      if (!transient || i >= tries || !isActive()) throw e
      await wait(1500 * i)
    }
  }
}

function loadIdentity(): Promise<GoogleIdentity> {
  const loaded = identity()
  if (loaded) return Promise.resolve(loaded)
  if (!scriptLoad) {
    scriptLoad = new Promise<GoogleIdentity>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      const fail = () => {
        script.remove()
        reject(new Error(t("Impossible de charger la connexion Google.")))
      }
      script.onerror = fail
      script.onload = () => {
        const api = identity()
        if (api) resolve(api)
        else fail()
      }
      document.head.append(script)
    }).catch((error: unknown) => {
      scriptLoad = undefined
      throw error
    })
  }
  return scriptLoad
}

export default function GoogleAuthButton({ disabled, onPowerPointCode }: {
  disabled: boolean
  onPowerPointCode?: (result: PowerPointCode) => void
}) {
  const { completeGoogleLogin } = useAuth()
  const button = useRef<HTMLDivElement>(null)
  const submitLock = useRef(false)
  const generation = useRef(0)
  const [enabled, setEnabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function openSession(credential: string, version: number) {
    if (submitLock.current || generation.current !== version) return
    submitLock.current = true
    setBusy(true)
    setError(null)
    try {
      if (onPowerPointCode) {
        const result = await request<PowerPointCode>('/api/auth/google/session/office-code', {
          method: 'POST', body: { credential }, auth: false,
        })
        if (generation.current === version) onPowerPointCode(result)
        return
      }
      const result = await request<AuthResponse>('/api/auth/google/session', {
        method: 'POST', body: { credential }, auth: false,
      })
      if (generation.current === version) completeGoogleLogin(result)
    } catch (err) {
      if (generation.current !== version) return
      setError(errorMessage(err))
      setReady(false)
    } finally {
      submitLock.current = false
      if (generation.current === version) setBusy(false)
    }
  }

  const openSessionRef = useRef(openSession)
  useEffect(() => { openSessionRef.current = openSession })

  useEffect(() => {
    const version = ++generation.current
    let active = true
    const element = button.current
    if (!element) return

    async function prepare() {
      try {
        const challenge = await withRetry(() => request<GoogleChallenge | undefined>('/api/auth/google/challenge', {
          method: 'POST', body: {}, auth: false,
        }), () => active)
        if (!active) return
        if (!challenge) {
          setEnabled(false)
          setReady(false)
          return
        }
        setEnabled(true)
        const api = await withRetry(loadIdentity, () => active, 3)
        if (!active || !element) return
        api.initialize({
          client_id: challenge.clientId,
          nonce: challenge.nonce,
          callback: ({ credential }) => {
            if (active) void openSessionRef.current(credential, version)
          },
        })
        // Google's medium button keeps the label generic, without the account name or email.
        api.renderButton(element, { theme: 'outline', size: 'medium', text: 'continue_with', locale: 'fr' })
        setReady(true)
      } catch {
        if (active) setError(t("La connexion Google est indisponible. Réessayez dans quelques instants."))
      }
    }
    void prepare()
    return () => {
      active = false
      generation.current = version + 1
      element.replaceChildren()
    }
  }, [attempt])

  function restart() {
    setError(null)
    setReady(false)
    setAttempt((value) => value + 1)
  }

  return (
    <div hidden={!enabled && !error} className="stack" aria-busy={busy}
      style={enabled || error ? undefined : { display: 'none' }}>
      <span className="muted small" style={{ textAlign: 'center' }}>{t("ou")}</span>
      <div ref={button} hidden={!ready}
        inert={busy || disabled} style={{ alignSelf: 'center', maxWidth: '100%' }} />
      <div aria-live="polite">
        {busy && <span className="muted small">{t("Connexion Google en cours…")}</span>}
        {error && <ErrorAlert message={error} />}
      </div>
      {error && !ready && (
        <button type="button" className="btn btn-outline" onClick={restart} disabled={busy || disabled}>
          {t("Réessayer avec Google")}
        </button>
      )}
    </div>
  )
}
