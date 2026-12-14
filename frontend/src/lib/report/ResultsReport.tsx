import { Sparkles } from 'lucide-react'
import type { QuestionResult, ResultsView } from '../../api/types'
import { formatDate, kindLabel, typeLabel } from '../format'
import { t } from '../i18n'

/**
 * Rapport de résultats mis en page pour un PDF A4 : chaque bloc (data-block) est photographié
 * séparément puis placé sur les pages, sans jamais être coupé en deux.
 * Couleurs fixes (thème clair) : le PDF est identique quel que soit le thème de l'écran.
 */

const COLORS = ['#2f5d9e', '#5e7f2e', '#8c3b4f', '#7a5a10', '#1f6e6b', '#4e5a70']
const LETTERS = 'ABCDEFGH'

const pct = (n: number) => `${Math.round(n)} %`

function Bars({ rows }: { rows: { label: string; value: number; note?: string; good?: boolean; color?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="rr-bars">
      {rows.map((r, i) => (
        <div key={i} className={`rr-bar ${r.good ? 'is-good' : ''}`}>
          <span className="rr-bar__label">{r.label}</span>
          <span className="rr-bar__track">
            <i style={{ width: `${(100 * r.value) / max}%`, background: r.color ?? COLORS[i % COLORS.length] }} />
          </span>
          <span className="rr-bar__value">{r.note}</span>
        </div>
      ))}
    </div>
  )
}

function QuestionBody({ q }: { q: QuestionResult }) {
  const kind = q.kind ?? 'CHOIX'
  const total = Math.max(1, q.answerCount)
  switch (kind) {
    case 'CHOIX':
      return (
        <div className="rr-choices">
          {q.choices.map((c, i) => (
            <div key={c.id} className={`rr-choice ${c.correct ? 'is-good' : ''}`}>
              <em style={{ background: COLORS[i % COLORS.length] }}>{LETTERS[i]}</em>
              <span className="rr-choice__label">
                {c.label}
                {c.correct && <b> ✓</b>}
              </span>
              <span className="rr-choice__track">
                <i style={{ width: `${c.percent}%`, background: COLORS[i % COLORS.length] }} />
              </span>
              <span className="rr-choice__value">
                {pct(c.percent)} <small>({c.count})</small>
              </span>
            </div>
          ))}
        </div>
      )
    case 'NUAGE': {
      const words = (q.words ?? []).slice(0, 30)
      const max = Math.max(1, ...words.map((w) => w.count))
      return words.length ? (
        <div className="rr-cloud">
          {words.map((w, i) => (
            <span key={w.text} style={{ fontSize: `${13 + (17 * w.count) / max}px`, color: COLORS[i % COLORS.length] }}>
              {w.text} <small>{w.count}</small>
            </span>
          ))}
        </div>
      ) : (
        <p className="rr-empty">{t('Aucune réponse.')}</p>
      )
    }
    case 'NOTE': {
      const dist = q.rating?.distribution ?? {}
      return (
        <div className="rr-rating">
          <div className="rr-rating__avg">
            <strong>{q.rating?.average != null ? q.rating.average.toFixed(1) : '—'}</strong>
            <span>/ 5</span>
            <div className="rr-stars">{'★★★★★'}</div>
          </div>
          <Bars
            rows={['5', '4', '3', '2', '1'].map((k) => ({
              label: `${k} ★`,
              value: dist[k] ?? 0,
              note: `${dist[k] ?? 0} · ${pct((100 * (dist[k] ?? 0)) / total)}`,
              color: '#e0a526',
            }))}
          />
        </div>
      )
    }
    case 'CLASSEMENT':
      return (
        <ol className="rr-ranking">
          {(q.ranking ?? []).map((r, i) => (
            <li key={r.choiceId}>
              <em>{i + 1}</em>
              <span>{r.label}</span>
              <small>{r.averagePosition != null ? t('position moyenne {n}', { n: r.averagePosition.toFixed(1) }) : ''}</small>
            </li>
          ))}
        </ol>
      )
    case 'COURTE':
      return (
        <div className="rr-graded">
          {q.expectedAnswer && (
            <p className="rr-expected">
              {t('Réponse attendue')} : <b>{q.expectedAnswer}</b>
            </p>
          )}
          {(q.graded ?? []).slice(0, 15).map((g, i) => (
            <div key={i} className={`rr-answer v-${(g.verdict ?? 'NONE').toLowerCase()}`}>
              <span>{g.text}</span>
              <b>{g.verdict === 'JUSTE' ? t('Juste') : g.verdict === 'PARTIEL' ? t('Partiel') : g.verdict === 'FAUX' ? t('Faux') : '—'}</b>
              <small>× {g.count}</small>
            </div>
          ))}
        </div>
      )
    case 'QR':
    case 'IDEES': {
      const items = (q.contributions ?? []).filter((c) => !c.hidden && !c.mergedInto).sort((a, b) => b.votes - a.votes).slice(0, 12)
      return (
        <div className="rr-ideas">
          {q.synthesis && (
            <p className="rr-synthesis">
              <b><Sparkles size={13} aria-hidden="true" /> {t('Synthèse IA')}</b> {q.synthesis}
            </p>
          )}
          {items.length === 0 && <p className="rr-empty">{t('Aucune contribution.')}</p>}
          {items.map((c) => (
            <div key={c.id} className="rr-idea">
              <b>▲ {c.votes}</b>
              <span>
                {c.text}
                {c.sourceCount ? <small> · {t('{n} idées regroupées', { n: c.sourceCount })}</small> : null}
              </span>
            </div>
          ))}
        </div>
      )
    }
    default: {
      const texts = (q.texts ?? []).slice(0, 15)
      return texts.length ? (
        <ul className="rr-texts">
          {texts.map((text, i) => (
            <li key={i}>« {text} »</li>
          ))}
        </ul>
      ) : (
        <p className="rr-empty">{t('Aucune réponse.')}</p>
      )
    }
  }
}

export default function ResultsReport({ results }: { results: ResultsView }) {
  const { session, leaderboard, questions } = results
  const quiz = session.activityType === 'QUIZ'
  const graded = questions.filter((q) => q.successRate !== undefined && q.successRate !== null)
  const average = graded.length ? (100 * graded.reduce((s, q) => s + (q.successRate ?? 0), 0)) / graded.length : null
  const answers = questions.reduce((s, q) => s + q.answerCount, 0)
  const hardest = graded.length ? [...graded].sort((a, b) => (a.successRate ?? 0) - (b.successRate ?? 0))[0] : null

  return (
    <div className="rr">
      <header className="rr-block rr-head" data-block>
        <div className="rr-brand">
          <i>Q</i> QuizFlow
        </div>
        <p className="rr-eyebrow">{t('Rapport de résultats')}</p>
        <h1>{session.activityTitle}</h1>
        <p className="rr-meta">
          {typeLabel[session.activityType]} · {t('code')} {session.code} · {formatDate(session.endedAt ?? session.createdAt)}
        </p>
      </header>

      <section className="rr-block rr-kpis" data-block>
        <div>
          <strong>{session.participantCount}</strong>
          <span>{t('participants')}</span>
        </div>
        <div>
          <strong>{questions.length}</strong>
          <span>{t('questions')}</span>
        </div>
        <div>
          <strong>{answers}</strong>
          <span>{t('réponses reçues')}</span>
        </div>
        {quiz && average !== null && (
          <div className="is-accent">
            <strong>{pct(average)}</strong>
            <span>{t('de réussite en moyenne')}</span>
          </div>
        )}
      </section>

      {quiz && graded.length > 0 && (
        <section className="rr-block rr-card" data-block>
          <h2>{t('Réussite par question')}</h2>
          <Bars
            rows={graded.map((q) => ({
              label: t('Q{n}', { n: q.position }),
              value: Math.round(100 * (q.successRate ?? 0)),
              note: pct(100 * (q.successRate ?? 0)),
              color: (q.successRate ?? 0) >= 0.5 ? '#5e7f2e' : '#8c3b4f',
            }))}
          />
          {hardest && (
            <p className="rr-note">
              {t('Question la moins réussie : Q{n} — {text}', { n: hardest.position, text: hardest.text })}
            </p>
          )}
        </section>
      )}

      {quiz && (
        <section className="rr-block rr-card" data-block>
          <h2>{t('Classement')}</h2>
          {leaderboard.length === 0 ? (
            <p className="rr-empty">{t('Aucun participant.')}</p>
          ) : (
            <>
              <div className="rr-podium">
                {[1, 0, 2].map((i) => {
                  const e = leaderboard[i]
                  return e ? (
                    <div key={i} className={`p${i + 1}`}>
                      <span>{e.pseudo}</span>
                      <small>
                        {e.score} / {graded.length}
                      </small>
                      <i>{e.rank}</i>
                    </div>
                  ) : (
                    <div key={i} className={`p${i + 1} is-empty`} />
                  )
                })}
              </div>
              {leaderboard.length > 3 && (
                <table className="rr-table">
                  <tbody>
                    {leaderboard.slice(3, 20).map((e) => (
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
            </>
          )}
        </section>
      )}

      {questions.map((q) => (
        <section key={q.id} className="rr-block rr-card rr-question" data-block>
          <div className="rr-question__head">
            <span className="rr-pill">{t('Question {n}', { n: q.position })}</span>
            <span className="rr-kind">{kindLabel[q.kind ?? 'CHOIX']}</span>
            <span className="rr-count">
              {q.answerCount} {t('réponse(s)')}
            </span>
            {quiz && q.successRate != null && (
              <span className={`rr-rate ${q.successRate >= 0.5 ? 'is-good' : 'is-bad'}`}>{pct(100 * q.successRate)}</span>
            )}
          </div>
          <h3>{q.text}</h3>
          {q.imageId && <img className="rr-image" src={`/api/public/images/${encodeURIComponent(q.imageId)}`} alt="" />}
          <QuestionBody q={q} />
        </section>
      ))}
    </div>
  )
}
