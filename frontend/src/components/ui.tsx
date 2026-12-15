import type { ReactNode } from 'react'
import type { ActivityStatus, SessionState } from '../api/types'
import type { ConnectionStatus } from '../realtime/useSessionChannel'
import { LETTERS, stateLabel, statusLabel } from '../lib/format'
import { t } from '../lib/i18n'
import { QuestionImage } from './QuestionImage'

/**
 * Icône de QuizFlow (application, favicon) : un Q dont la queue devient une vague, le « flow ».
 */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg className="brand-logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#1b2a4a" />
      <circle cx="29" cy="28" r="15" fill="none" stroke="#fff" strokeWidth="6.5" />
      <path d="M35 38c5 8 11 12 19 11" fill="none" stroke="#b5d38a" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Nom de l'application : le Q à vague sert de première lettre, « Flow » et le point du i sont en vert,
 * et la vague du Q se prolonge sous le mot.
 */
export function Brand() {
  return (
    <span className="brand-name" role="img" aria-label="QuizFlow">
      <svg className="brand-name__q" viewBox="4.75 4.75 60 60" aria-hidden="true">
        <circle cx="29" cy="28" r="19" fill="none" strokeWidth="8.5" />
        <path d="M36 41c4 9 10 17 20 19" fill="none" strokeWidth="8" strokeLinecap="round" />
      </svg>
      <span className="brand-name__rest" aria-hidden="true">
        u<span className="brand-name__i">ı<i /></span>z<span className="brand-name__flow">Flow</span>
        <svg className="brand-name__wave" viewBox="0 0 230 16" preserveAspectRatio="none">
          <path d="M2 6c48 8 108 8 226-2" fill="none" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </span>
    </span>
  )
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
