import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { ResultsView } from '../../api/types'
import { ErrorAlert, PageLoader, ResultBars } from '../../components/ui'
import { KindResults } from '../../components/KindResults'
import { formatDate, typeLabel } from '../../lib/format'
import { getLang, t } from '../../lib/i18n'
import { saveBlob } from '../../api/client'
import './ResultsPage.css'
import { DecisionPanel } from '../../components/DecisionPanel'
import { QuestionImage } from '../../components/QuestionImage'

/** Détail d'une session terminée : statistiques par question et classement (W6). */
export default function ResultsPage({ inOffice = false }: { inOffice?: boolean }) {
  const { id } = useParams()
  const [results, setResults] = useState<ResultsView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    api.sessionResults(id).then(setResults).catch((e) => setError(errorMessage(e)))
  }, [id])

  if (error) return <ErrorAlert message={error} />
  if (!results) return <PageLoader />

  const { session, leaderboard, questions } = results
  const quiz = session.activityType === 'QUIZ'
  // Seules les questions à choix sont notées.
  // Seules les questions avec une bonne réponse sont notées (elles ont un taux de réussite).
  const graded = questions.filter((q) => q.successRate !== undefined && q.successRate !== null)

  /** Classeur Excel préparé par le serveur : résumé, réponses de chaque participant, statistiques par question. */
  const exportExcel = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      const { blob, filename } = await api.exportResults(session.id, getLang(), zone)
      saveBlob(blob, filename ?? `QuizFlow - ${session.code}.xlsx`)
    } catch (e) {
      setExportError(errorMessage(e))
    } finally {
      setExporting(false)
    }
  }

  /** Rapport PDF (résultats et statistiques), construit dans le navigateur. */
  const exportPdf = async () => {
    setPdfBusy(true)
    setExportError(null)
    try {
      const { buildResultsPdf, resultsPdfName } = await import('../../lib/report/resultsPdf')
      saveBlob(await buildResultsPdf(results), resultsPdfName(results))
    } catch (e) {
      setExportError(errorMessage(e))
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div className={inOffice ? "stack results-page office-results" : "stack results-page"} style={{ gap: 22 }}>
      <div className="page-head">
        <div className="stack" style={{ gap: 6 }}>
          <Link to={inOffice ? '/office' : '/history'} className="small">
            {inOffice ? t("← Retour à la diapositive") : t("← Historique")}
          </Link>
          <h1>{session.activityTitle}</h1>
          <p className="muted">
            {typeLabel[session.activityType]} {t("· code")}{' '}{session.code} · {formatDate(session.endedAt ?? session.createdAt)}
          </p>
        </div>
        <div className="results-export no-print">
          <button className="btn btn-primary" onClick={exportExcel} disabled={exporting}>
            {exporting ? t('Préparation…') : t('Télécharger (Excel)')}
          </button>
          <button className="btn btn-outline" onClick={exportPdf} disabled={pdfBusy}>
            {pdfBusy ? t('Préparation…') : t('Télécharger (PDF)')}
          </button>
        </div>
      </div>
      <ErrorAlert message={exportError} />
      <p className="results-export__hint muted small no-print">
        {quiz
          ? t('Le fichier Excel contient le classement, la réponse de chaque participant à chaque question et les statistiques.')
          : t('Sondage : le fichier Excel contient les statistiques par question ; les réponses restent anonymes.')}
      </p>

      <div className="kpis">
        <div className="kpi">
          <div className="value">{session.participantCount}</div>
          <div className="label">{t("participants")}</div>
        </div>
        <div className="kpi">
          <div className="value">{questions.length}</div>
          <div className="label">{t("questions")}</div>
        </div>
        {quiz && (
          <div className="kpi">
            <div className="value">
              {graded.length === 0 ? 0 : Math.round((100 * graded.reduce((s, q) => s + (q.successRate ?? 0), 0)) / graded.length)}%
            </div>
            <div className="label">{t("de bonnes réponses en moyenne")}</div>
          </div>
        )}
      </div>

      {questions.map((q) => (
        <div key={q.id} className="card stack">
          <div className="row">
            <span className="badge badge-primary">{t('Question {n}', { n: q.position })}</span>
            <span className="muted small">
              {q.answerCount} {q.kind === 'QR' ? 'question(s)' : q.kind === 'IDEES' ? t("idée(s)") : t("réponse(s)")}
            </span>
            {quiz && q.successRate !== undefined && q.successRate !== null && (
              <span className={`badge ${q.successRate >= 0.5 ? 'badge-success' : 'badge-danger'}`}>{Math.round(q.successRate * 100)}{t("% de réussite")}</span>
            )}
          </div>
          <h2>{q.text}</h2>
          {q.imageId && <QuestionImage id={q.imageId} alt="" />}
          {(q.kind ?? 'CHOIX') === 'CHOIX' ? (
            <ResultBars items={q.choices.map((c) => ({ id: c.id, label: c.label, count: c.count, correct: c.correct, imageId: c.imageId }))} total={q.answerCount} revealCorrect={q.choices.some((c) => c.correct)} />
          ) : (
            <KindResults kind={q.kind!} data={q} />
          )}
        </div>
      ))}

      {!quiz && <DecisionPanel results={results} />}

      {quiz && (
        <div className="card">
          <h2 style={{ marginBottom: 12 }}>{t("Classement")}</h2>
          {leaderboard.length === 0 ? (
            <p className="muted">{t("Aucun participant.")}</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t("Rang")}</th>
                  <th>{t("Pseudo")}</th>
                  <th>{t("Score")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((e) => (
                  <tr key={e.pseudo}>
                    <td>{e.rank}</td>
                    <td>{e.pseudo}</td>
                    <td>
                      {e.score} / {graded.length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
