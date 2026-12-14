import type { ReactNode } from 'react'
import type { ActivityStatus, SessionState } from '../api/types'
import type { ConnectionStatus } from '../realtime/useSessionChannel'
import { LETTERS, stateLabel, statusLabel } from '../lib/format'
import { t } from '../lib/i18n'
import { QuestionImage } from './QuestionImage'

/** Déclinaisons du logo officiel fourni : fichier original, sans redessiner la marque. */
export function Logo({ size = 30 }: { size?: number }) {
  return <svg className="brand-logo brand-logo--official" width={size} height={size} viewBox="130 35 630 630" aria-hidden="true"><image href="/brand/quizflow-official.png" width="2170" height="725" /></svg>
}

export function Brand() {
  return <svg className="brand-name brand-wordmark" width="156" height="48" viewBox="130 35 1940 630" role="img" aria-label="QuizFlow"><image href="/brand/quizflow-official.png" width="2170" height="725" /></svg>
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label={t("Chargement")} />
}

export function PageLoader() {
  return (
    <div className="center-page">
      <Spinner />
    </div>
  )
}

export function ErrorAlert({ message }: { message: string | null | undefined }) {
  if (!message) return null
  return <div className="alert alert-error">{message}</div>
}

export function StatusBadge({ status }: { status: ActivityStatus }) {
  const cls = status === 'PRETE' ? 'badge-success' : status === 'BROUILLON' ? 'badge-warning' : ''
  return <span className={`badge ${cls}`}>{statusLabel[status]}</span>
}

export function StateBadge({ state }: { state: SessionState }) {
  const cls =
    state === 'TERMINEE' ? 'badge-success' : state === 'ANNULEE' ? 'badge-danger' : state === 'EN_ATTENTE' ? 'badge-warning' : 'badge-primary'
  return <span className={`badge ${cls}`}>{stateLabel[state]}</span>
}

export function ChoiceLetter({ index }: { index: number }) {
  return (
    <span className="choice-letter" style={{ background: `var(--c${index % 6})` }}>
      {LETTERS[index] ?? index + 1}
    </span>
  )
}

export function ConnectionIndicator({ status }: { status: ConnectionStatus }) {
  const label = status === 'connected' ? t("En direct") : status === 'connecting' ? t("Connexion…") : t("Reconnexion…")
  return (
    <span className={`conn ${status}`}>
      <span className="dot" /> {label}
    </span>
  )
}

export interface BarItem {
  id: string
  label: string
  count: number
  correct?: boolean
  imageId?: string | null
}

/** Barres de résultats (écran projeté, résultats, écran étudiant). */
export function ResultBars({ items, total, revealCorrect }: { items: BarItem[]; total: number; revealCorrect?: boolean }) {
  return (
    <div className="bars">
      {items.map((item, i) => {
        const pct = total === 0 ? 0 : Math.round((100 * item.count) / total)
        const cls = revealCorrect ? (item.correct ? 'correct' : 'dim') : ''
        return (
          <div key={item.id} className={`bar-row ${cls}`}>
            <ChoiceLetter index={i} />
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${pct}%`, background: `var(--c${i % 6})` }} />
              <div className="bar-label">
                {item.imageId && <QuestionImage id={item.imageId} variant="thumb" />}
                {item.label}
                {revealCorrect && item.correct && <span className="badge badge-success">{t("Bonne réponse")}</span>}
              </div>
            </div>
            <div className="bar-value">
              {pct}%<small>{item.count} {t("rép.")}</small>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card empty">{children}</div>
}
