import { FileText, Laptop, MonitorPlay, Presentation, Smartphone, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/api'
import type { AccountView } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { PageLoader } from '../../components/ui'
import { initials } from '../../lib/format'
import { locale, t } from '../../lib/i18n'
import { errorMessage } from '../../lib/uiErrors'
import PasswordInput from './PasswordInput'
import './SettingsPage.css'

type Status = { kind: 'success' | 'error'; text: string } | null

const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Chiffre qui monte jusqu'à sa valeur à l'affichage. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (reduceMotion() ? value : 0))
  useEffect(() => {
    if (reduceMotion()) {
      setShown(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1100)
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown.toLocaleString(locale())}</>
}

/** Force indicative d'un mot de passe, de 0 à 4. */
function strength(password: string): number {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return Math.max(1, score)
}

const STRENGTH = ['', 'Faible', 'Moyen', 'Bon', 'Excellent']

function Notice({ status }: { status: Status }) {
  if (!status) return null
  return (
    <p className={`alert ${status.kind === 'success' ? 'alert-success' : 'alert-error'} settings-notice`} role="status">
      {status.text}
    </p>
  )
}

export default function SettingsPage() {
  const { updateSession } = useAuth()
  const [account, setAccount] = useState<AccountView | null>(null)
  const [loadError, setLoadError] = useState('')

  const [name, setName] = useState('')
  const [nameStatus, setNameStatus] = useState<Status>(null)
  const [savingName, setSavingName] = useState(false)

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [passwordStatus, setPasswordStatus] = useState<Status>(null)
  const [savingPassword, setSavingPassword] = useState(false)

  const [confirmLogout, setConfirmLogout] = useState(false)
  const [devicesStatus, setDevicesStatus] = useState<Status>(null)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    api
      .account()
      .then((a) => {
        setAccount(a)
        setName(a.displayName)
      })
      .catch((e) => setLoadError(errorMessage(e)))
  }, [])

  if (loadError) return <p className="alert alert-error">{loadError}</p>
  if (!account) return <PageLoader />

  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    setSavingName(true)
    setNameStatus(null)
    try {
      const res = await api.renameAccount(name.trim())
      updateSession(res)
      setAccount({ ...account, displayName: res.teacher.displayName })
      setNameStatus({ kind: 'success', text: t('Nom mis à jour.') })
    } catch (err) {
      setNameStatus({ kind: 'error', text: errorMessage(err) })
    } finally {
      setSavingName(false)
    }
  }

  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordStatus(null)
    if (next !== confirm) {
      setPasswordStatus({ kind: 'error', text: t('Les deux mots de passe ne correspondent pas.') })
      return
    }
    setSavingPassword(true)
    try {
      const res = await api.changePassword(account.passwordSet ? current : null, next)
      updateSession(res)
      setAccount({ ...account, passwordSet: true })
      setCurrent('')
      setNext('')
      setConfirm('')
      setPasswordStatus({ kind: 'success', text: t('Mot de passe enregistré. Vos autres appareils ont été déconnectés.') })
    } catch (err) {
      setPasswordStatus({ kind: 'error', text: errorMessage(err) })
    } finally {
      setSavingPassword(false)
    }
  }

  const logoutOthers = async () => {
    setLoggingOut(true)
    setDevicesStatus(null)
    try {
      updateSession(await api.logoutOtherDevices())
      setConfirmLogout(false)
      setDevicesStatus({ kind: 'success', text: t('Vos autres appareils ont été déconnectés.') })
    } catch (err) {
      setDevicesStatus({ kind: 'error', text: errorMessage(err) })
    } finally {
      setLoggingOut(false)
    }
  }

  const since = new Date(account.createdAt).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
  const score = strength(next)
  const nameChanged = name.trim() !== account.displayName && name.trim().length > 0

  return (
    <div className="settings">
      <section className="settings-hero">
        <span className="settings-avatar" aria-hidden="true">
          {initials(account.displayName)}
        </span>
        <div className="settings-hero__text">
          <h1>{account.displayName}</h1>
          <p>{account.email}</p>
          <div className="settings-hero__badges">
            <span className="badge">{t('Membre depuis {date}', { date: since })}</span>
            {account.googleLinked && <span className="badge badge-primary">{t('Compte Google associé')}</span>}
          </div>
        </div>
      </section>

      <section className="settings-stats" aria-label={t('Mon activité')}>
        {[
          { icon: <FileText size={20} />, value: account.stats.activities, label: 'Activités créées' },
          { icon: <Presentation size={20} />, value: account.stats.sessions, label: 'Sessions animées' },
          { icon: <Users size={20} />, value: account.stats.participants, label: 'Participants' },
        ].map((s, i) => (
          <div key={s.label} className="settings-stat" style={{ animationDelay: `${i * 0.08}s` }}>
            <span className="settings-stat__icon" aria-hidden="true">
              {s.icon}
            </span>
            <strong>
              <CountUp value={s.value} />
            </strong>
            <span>{t(s.label)}</span>
          </div>
        ))}
      </section>

      <div className="settings-grid">
        <section className="card settings-card">
          <header>
            <h2>{t('Profil')}</h2>
            <p>{t('Ce nom apparaît dans votre espace et sur vos sessions.')}</p>
          </header>
          <form onSubmit={saveName} className="settings-form">
            <div className="field">
              <label htmlFor="settings-name">{t('Nom affiché')}</label>
              <input id="settings-name" className="input" maxLength={100} required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="settings-email">{t('Adresse e-mail')}</label>
              <input id="settings-email" className="input" value={account.email} readOnly disabled />
            </div>
            <Notice status={nameStatus} />
            <button className="btn btn-primary" disabled={!nameChanged || savingName}>
              {savingName ? t('Enregistrement…') : t('Enregistrer')}
            </button>
          </form>
        </section>

        <section className="card settings-card">
          <header>
            <h2>{account.passwordSet ? t('Mot de passe') : t('Définir un mot de passe')}</h2>
            <p>
              {account.passwordSet
                ? t('Après le changement, vos autres appareils seront déconnectés.')
                : t('Votre compte a été créé avec Google. Ajoutez un mot de passe pour pouvoir aussi vous connecter avec votre e-mail.')}
            </p>
          </header>
          <form onSubmit={savePassword} className="settings-form">
            {account.passwordSet && (
              <div className="field">
                <label htmlFor="settings-current">{t('Mot de passe actuel')}</label>
                <PasswordInput id="settings-current" className="input" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label htmlFor="settings-new">{t('Nouveau mot de passe (8 caractères minimum)')}</label>
              <PasswordInput id="settings-new" className="input" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
              <div className={`settings-strength s${score}`} aria-live="polite">
                <span className="settings-strength__bar">
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={n <= score ? 'is-on' : ''} />
                  ))}
                </span>
                {score > 0 && <small>{t(STRENGTH[score])}</small>}
              </div>
            </div>
            <div className="field">
              <label htmlFor="settings-confirm">{t('Confirmer le nouveau mot de passe')}</label>
              <PasswordInput id="settings-confirm" className="input" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              {confirm && next === confirm && <small className="settings-match">✓ {t('Les mots de passe correspondent')}</small>}
            </div>
            <Notice status={passwordStatus} />
            <div className="settings-actions">
              <button className="btn btn-primary" disabled={savingPassword || next.length < 8 || !confirm}>
                {savingPassword ? t('Enregistrement…') : t('Enregistrer le mot de passe')}
              </button>
              {account.passwordSet && (
                <Link className="small" to="/forgot-password">
                  {t('Mot de passe oublié ?')}
                </Link>
              )}
            </div>
          </form>
        </section>

        <section className="card settings-card settings-devices">
          <header>
            <h2>{t('Appareils connectés')}</h2>
            <p>{t('Vous avez utilisé QuizFlow sur un ordinateur partagé ? Fermez la session partout ailleurs : navigateurs, PowerPoint, Teams et Google Meet. Cet appareil reste connecté.')}</p>
          </header>
          <div className="settings-devices__art" aria-hidden="true">
            <span><Laptop size={22} /></span>
            <span><Smartphone size={22} /></span>
            <span><MonitorPlay size={22} /></span>
          </div>
          <Notice status={devicesStatus} />
          {confirmLogout ? (
            <div className="settings-actions">
              <button type="button" className="btn btn-danger" onClick={logoutOthers} disabled={loggingOut}>
                {loggingOut ? t('Déconnexion…') : t('Oui, déconnecter les autres appareils')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmLogout(false)} disabled={loggingOut}>
                {t('Annuler')}
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-outline" onClick={() => setConfirmLogout(true)}>
              {t('Déconnecter mes autres appareils')}
            </button>
          )}
        </section>
      </div>
    </div>
  )
}
