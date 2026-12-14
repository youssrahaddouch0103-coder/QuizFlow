import { History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { SessionSummary } from '../../api/types'
import { Empty, ErrorAlert, PageLoader, StateBadge } from '../../components/ui'
import { formatDate, typeLabel } from '../../lib/format'
import { t } from '../../lib/i18n'

export default function HistoryPage() {
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listSessions().then(setSessions).catch((e) => setError(errorMessage(e)))
  }, [])

  if (error) return <ErrorAlert message={error} />
  if (!sessions) return <PageLoader />

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="page-head">
        <div>
          <h1>{t("Historique")}</h1>
        </div>
      </div>
      {sessions.length === 0 ? (
        <Empty>
          <p className="empty-icon" aria-hidden="true"><History size={34} /></p>
          <p>{t("Aucune session pour le moment.")}</p>
        </Empty>
      ) : (
        <div className="card history-list" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>{t("Activité")}</th>
                <th>{t("Type")}</th>
                <th>{t("Date")}</th>
                <th>{t("Participants")}</th>
                <th>{t("État")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.activityTitle}</strong>
                    <div className="muted small">{t("code")}{' '}{s.code}</div>
                  </td>
                  <td>{typeLabel[s.activityType]}</td>
                  <td>{formatDate(s.createdAt)}</td>
                  <td>{s.participantCount}</td>
                  <td>
                    <StateBadge state={s.state} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {s.state === 'TERMINEE' && (
                      <Link className="btn btn-outline btn-sm" to={`/sessions/${s.id}/results`}>
                        {t("Résultats")}
                      </Link>
                    )}
                    {['EN_ATTENTE', 'QUESTION_OUVERTE', 'QUESTION_FERMEE'].includes(s.state) && (
                      <Link className="btn btn-primary btn-sm" to={`/sessions/${s.id}/live`}>
                        {t("Reprendre")}
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
