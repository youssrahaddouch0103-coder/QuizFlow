import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../../api/api'
import type { Activity } from '../../../api/types'
import { useAuth } from '../../../auth/AuthContext'
import { officeSession } from '../../../auth/officeSession'
import LanguageMenu from '../../../components/LanguageMenu'
import ThemeToggle from '../../../components/ThemeToggle'
import { Logo, PageLoader } from '../../../components/ui'
import { office } from '../../../lib/embed'
import { typeLabel } from '../../../lib/format'
import { createLinkedSlide, observePowerPoint, readOfficeView, readSelectedSlide, supportsSlideLinks, writeSelectedSlideLink, type SelectedSlide } from '../../../lib/officePowerPoint'
import { errorMessage } from '../../../lib/uiErrors'
import OfficeEmailLogin from '../OfficeEmailLogin'
import OfficeGoogleLogin from '../OfficeGoogleLogin'
import '../Embed.css'
import './PowerPointPane.css'
import { t } from '../../../lib/i18n'

type Host = { sdk: Awaited<ReturnType<typeof office>>; editing: boolean; capable: boolean; selected: SelectedSlide | null }
type Feedback = { kind: 'ok' | 'error'; title: string; text?: string }

/**
 * Panneau QuizFlow (onglet Accueil de PowerPoint), pensé pour être compris sans explication :
 *  1. la diapositive sélectionnée et son activité, en haut ;
 *  2. créer un quiz ou un sondage ;
 *  3. un bouton par activité prête : « Mettre sur cette diapositive ».
 */
export default function PowerPointPane() {
  const { teacher, loading, logout } = useAuth()
  const returned = useLocation().state as { previewId?: string } | null
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [query, setQuery] = useState('')
  const [host, setHost] = useState<Host | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const refreshSequence = useRef(0)

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current
    const [sdk, view, capable] = await Promise.all([office(), readOfficeView(), supportsSlideLinks()])
    const selected = view === 'edit' && capable ? await readSelectedSlide().catch(() => null) : null
    if (sequence === refreshSequence.current) setHost({ sdk, editing: view === 'edit', capable, selected })
  }, [])

  // Suit la diapositive sélectionnée : le haut du panneau se met à jour tout seul.
  useEffect(() => {
    void refresh()
    const stop = observePowerPoint(() => void refresh())
    return () => {
      refreshSequence.current += 1
      stop()
    }
  }, [refresh])

  useEffect(() => {
    if (!teacher) return
    let active = true
    api
      .listActivities()
      .then((items) => active && setActivities(items.filter((a) => a.status !== 'ARCHIVEE')))
      .catch((err) => active && setFeedback({ kind: 'error', title: t("Impossible de charger vos activités."), text: errorMessage(err) }))
    return () => {
      active = false
    }
  }, [teacher])

  if (loading || !host) return <PageLoader />

  const show = (f: Feedback) => {
    setFeedback(f)
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /** Relie l'activité à la diapositive sélectionnée (ou à une nouvelle diapositive s'il n'y en a pas). */
  const place = async (activity: Activity) => {
    if (busyId) return
    setBusyId(activity.id)
    setFeedback(null)
    try {
      const current = host.capable && host.editing ? await readSelectedSlide().catch(() => null) : null
      if (current) await writeSelectedSlideLink(current, activity.id)
      else await createLinkedSlide(activity.id)
      await refresh()
      show({
        kind: 'ok',
        title: t(current ? '« {title} » est prêt sur la diapositive.' : '« {title} » est prêt sur la diapositive ajoutée à la fin.', { title: activity.title || t('Sans titre') }),
        text: t("Dernière étape : Accueil → Compléments → QuizFlow. Le cadre affichera ce quiz. Pensez à enregistrer le fichier."),
      })
    } catch (err) {
      show({
        kind: 'error',
        title: t("Ça n’a pas marché."),
        text: err instanceof Error && err.message ? err.message : errorMessage(err),
      })
    } finally {
      setBusyId(null)
    }
  }

  const signOut = async () => {
    await officeSession.logout().catch(() => undefined)
    setActivities(null)
    logout()
  }

  const header = (
    <header className="pp-header">
      <div className="brand">
        <Logo size={26} /> QuizFlow
      </div>
      <div className="pp-tools">
        <LanguageMenu />
        <ThemeToggle />
      </div>
    </header>
  )

  if (!teacher) {
    return (
      <main className="pp">
        {header}
        <h1 className="pp-title">{t("Connexion")}</h1>
        <OfficeEmailLogin />
        <details className="office-alternative">
          <summary>{t("Se connecter avec Google")}</summary>
          <OfficeGoogleLogin officeUi={host.sdk?.context.ui} />
        </details>
        <p className="pp-links">
          <Link to="/office/panel/register">{t("Créer un compte")}</Link>
          <Link to="/office/panel/forgot-password">{t("Mot de passe oublié ?")}</Link>
        </p>
      </main>
    )
  }

  const canPlace = !!host.sdk && host.capable && host.editing
  const linkedId = host.selected?.link?.activityId
  const linked = activities?.find((a) => a.id === linkedId)
  const q = query.trim().toLocaleLowerCase('fr')
  const items = (activities ?? [])
    .filter((a) => !q || (a.title ?? '').toLocaleLowerCase('fr').includes(q))
    .sort((a, b) => Number(b.status === 'PRETE') - Number(a.status === 'PRETE'))

  return (
    <main className="pp">
      {header}
      <div ref={top} />

      {/* 1. La diapositive sélectionnée */}
      <section className={`pp-slide ${linked ? 'is-linked' : ''}`} aria-live="polite">
        <span className="pp-step">1</span>
        <div>
          <small>{t("Diapositive sélectionnée")}</small>
          {!canPlace ? (
            <strong>{t("Passez en mode édition pour choisir une diapositive.")}</strong>
          ) : linked ? (
            <strong>✓ {linked.title || t("Sans titre")}</strong>
          ) : host.selected ? (
            <strong>{t("Pas encore de quiz")}</strong>
          ) : (
            <strong>{t("Cliquez sur une diapositive à gauche")}</strong>
          )}
        </div>
      </section>

      {feedback && (
        <div className={`pp-feedback pp-feedback--${feedback.kind}`} role="status">
          <strong>{feedback.title}</strong>
          {feedback.text && <p>{feedback.text}</p>}
          <button type="button" className="pp-feedback__close" aria-label={t("Fermer")} onClick={() => setFeedback(null)}>
            ✕
          </button>
        </div>
      )}

      {/* 2. Créer */}
      <div className="pp-create">
        <Link className="btn btn-primary" to="/office/panel/activities/new?type=QUIZ">
          {t("+ Nouveau quiz")}
        </Link>
        <Link className="btn btn-outline" to="/office/panel/activities/new?type=SONDAGE">
          {t("+ Nouveau sondage")}
        </Link>
      </div>

      {/* 3. Choisir */}
      <section className="pp-list-section">
        <h2 className="pp-subtitle">
          <span className="pp-step">2</span> {t("Choisissez une activité")}
        </h2>
        {activities && activities.length > 5 && (
          <input className="input" type="search" placeholder={t("Rechercher…")} aria-label={t("Rechercher une activité")} value={query} onChange={(e) => setQuery(e.target.value)} />
        )}
        {!activities ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <p className="muted">{t("Aucune activité. Créez votre premier quiz ci-dessus.")}</p>
        ) : (
          <ul className="pp-list">
            {items.map((a) => {
              const ready = a.status === 'PRETE'
              const here = a.id === linkedId
              return (
                <li key={a.id} className={`${here ? 'is-here' : ''} ${returned?.previewId === a.id ? 'is-new' : ''}`}>
                  <div className="pp-item__text">
                    <strong>{a.title || t("Sans titre")}</strong>
                    <small>
                      {typeLabel[a.type]} · {a.questions.length > 1 ? t('{n} questions', { n: a.questions.length }) : t('{n} question', { n: a.questions.length })}
                      {!ready && t(" · brouillon")}
                    </small>
                  </div>
                  <div className="pp-item__actions">
                    {ready ? (
                      here ? (
                        <span className="pp-here">{t("✓ Sur cette diapositive")}</span>
                      ) : (
                        <button type="button" className="btn btn-primary btn-sm" disabled={!!busyId || !canPlace} onClick={() => void place(a)}>
                          {busyId === a.id ? '…' : t("Mettre sur la diapositive")}
                        </button>
                      )
                    ) : (
                      <Link className="btn btn-outline btn-sm" to={`/office/panel/activities/${a.id}/edit`}>
                        {t("Terminer")}
                      </Link>
                    )}
                    {ready && (
                      <Link className="pp-edit" to={`/office/panel/activities/${a.id}/edit`}>
                        {t("Modifier")}
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* 3. Rappel de la suite */}
      <section className="pp-next">
        <h2 className="pp-subtitle">
          <span className="pp-step">3</span> {t("Pendant le diaporama")}
        </h2>
        <p>{t("Cliquez sur « Lancer la session » dans le cadre QuizFlow de la diapositive.")}</p>
      </section>

      <button type="button" className="pp-logout" onClick={() => void signOut()}>
        {t("Se déconnecter")}
      </button>
    </main>
  )
}
