import type { ReactNode } from 'react'
import type { Activity } from '../../api/types'
import { StatusBadge } from '../../components/ui'
import ActivitySymbol from '../../components/ActivitySymbol'
import { formatDate, typeLabel } from '../../lib/format'
import { serverText } from '../../lib/uiErrors'
import { t } from '../../lib/i18n'

/** Une ligne de la liste « Mes activités » : symbole, titre et détails, état, actions. */
export default function ActivityCard({ activity, children }: { activity: Activity; children: ReactNode }) {
  return (
    <li className="dashboard-card">
      <span className={`dashboard-card__icon ${activity.type === 'SONDAGE' ? 'is-poll' : ''}`} aria-hidden="true">
        <ActivitySymbol kind={activity.type === 'SONDAGE' ? 'poll' : 'quiz'} />
      </span>
      <div className="dashboard-card__details">
        <h2>{activity.title || t("Sans titre")}</h2>
        <p className="muted small">
          <span className="dashboard-card__type">{typeLabel[activity.type]}</span>
          {' · '}
          {activity.questionCount} {activity.questionCount === 1 ? 'question' : 'questions'}
          {activity.updatedAt && <> {t("· Modifiée le")}{' '}<time dateTime={activity.updatedAt}>{formatDate(activity.updatedAt)}</time></>}
        </p>
        {activity.locked && <p className="muted small">{t("Pour modifier cette activité, dupliquez-la.")}</p>}
        {activity.status === 'BROUILLON' && activity.errors.length > 0 && (
          <p className="small dashboard-card-note">{serverText(activity.errors[0])}</p>
        )}
      </div>
      <div className="dashboard-card__status">
        <StatusBadge status={activity.status} />
        {activity.locked && <span className="badge">{t("Déjà utilisée")}</span>}
      </div>
      <div className="actions dashboard-card__actions">{children}</div>
    </li>
  )
}
