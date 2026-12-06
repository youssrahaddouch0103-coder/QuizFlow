import { useCallback, useState } from 'react'
import { api } from '../../api/api'
import { errorMessage } from '../../lib/uiErrors'
import type { ActivityType, AiGeneratedQuestion, CourseDocument } from '../../api/types'
import { ErrorAlert, Spinner } from '../../components/ui'
import DocumentLibrary from './DocumentLibrary'
import './AiPanel.css'
import { t, getLang } from '../../lib/i18n'

type Source = 'text' | 'pdf'

/**
 * W7 — l'IA propose, l'enseignant décide : les questions générées s'affichent ici,
 * et ne rejoignent l'activité que si l'enseignant clique sur "Ajouter".
 */
export default function AiPanel({ type, onAdd }: { type: ActivityType; onAdd: (q: AiGeneratedQuestion[]) => void }) {
  const [source, setSource] = useState<Source>('text')
  const [text, setText] = useState('')
  const [count, setCount] = useState(3)
  const [difficulty, setDifficulty] = useState('moyen')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<AiGeneratedQuestion[]>([])
  const [model, setModel] = useState<string | null>(null)
  const [doc, setDoc] = useState<CourseDocument | null>(null)
  const [topic, setTopic] = useState('')
  // Carte repliée par défaut : elle ne prend de la place que si l'enseignant l'ouvre.
  const [open, setOpen] = useState(false)
  const selectDoc = useCallback((d: CourseDocument | null) => setDoc(d), [])

  const generate = async () => {
    setBusy(true)
    setError(null)
    try {
      const res =
        source === 'pdf' && doc
          ? await api.generateFromDocument(doc.id, { topic: topic.trim() || undefined, type, count, difficulty, language: getLang() })
          : await api.generateQuestions({ text, type, count, difficulty, language: getLang() })
      setSuggestions(res.questions)
      setModel(res.model)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const accept = (items: AiGeneratedQuestion[]) => {
    onAdd(items)
    setSuggestions((s) => s.filter((q) => !items.includes(q)))
  }

  const length = text.trim().length
  const tooShort = length < 50
  const docReady = doc?.status === 'READY'
  const canGenerate = source === 'text' ? !tooShort : docReady

  return (
    <section className="ai-hero" aria-labelledby="ai-hero-title">
      <div className="ai-hero__grid">
        <h2 id="ai-hero-title" className="ai-hero__title">
          <button type="button" className="ai-hero__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span>{t("Générer avec l’IA")}</span>
            <span aria-hidden="true">{open ? '−' : '+'}</span>
          </button>
        </h2>

        {open && (
        <div className="ai-hero__panel">
          <div className="ai-hero__tabs" role="tablist" aria-label={t("Source du contenu")}>
            <button type="button" role="tab" aria-selected={source === 'text'} className={source === 'text' ? 'is-selected' : ''} onClick={() => setSource('text')}>
              {t("Coller un texte")}
            </button>
            <button type="button" role="tab" aria-selected={source === 'pdf'} className={source === 'pdf' ? 'is-selected' : ''} onClick={() => setSource('pdf')}>
              {t("Importer un PDF")}
            </button>
          </div>

          {source === 'text' ? (
            <>
              <label className="ai-hero__field">
                <span className="sr-only">{t("Votre texte")}</span>
                <textarea
                  className="textarea ai-hero__textarea"
                  maxLength={20000}
                  placeholder={t("Collez le texte à utiliser pour créer vos questions")}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <p className={`ai-hero__count ${tooShort ? '' : 'is-ready'}`}>
                {tooShort ? t('{n} / 50 caractères minimum', { n: length }) : t('{n} caractères', { n: length })}
              </p>
            </>
          ) : (
            <>
              <DocumentLibrary selectedId={doc?.id ?? null} onSelect={selectDoc} />
              {doc && (
                <label className="ai-hero__topic">
                  <span>
                    {t('Sujet à traiter')} <em>{t('(facultatif)')}</em>
                  </span>
                  <input
                    className="input"
                    maxLength={200}
                    placeholder={t("Ex. Les priorités du projet")}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                                  </label>
              )}
            </>
          )}

          <div className="ai-hero__options">
            <label>
              {t("Nombre de questions")}
              <select className="select" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n > 1 ? t('{n} questions', { n }) : t('{n} question', { n })}
                  </option>
                ))}
              </select>
            </label>
            {type === 'QUIZ' && (
              <label>
                {t("Difficulté")}
                <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="facile">{t("Facile")}</option>
                  <option value="moyen">{t("Moyen")}</option>
                  <option value="difficile">{t("Difficile")}</option>
                </select>
              </label>
            )}
          </div>

          <button type="button" className="btn btn-accent ai-hero__generate" disabled={busy || !canGenerate} onClick={generate}>
            {busy ? (
              <>
                <Spinner /> {t("Génération des questions…")}
              </>
            ) : (
              <>{t("Générer les questions →")}</>
            )}
          </button>
          <ErrorAlert message={error} />
        </div>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div className="ai-hero__results">
          <div className="ai-hero__results-head">
            <strong>{suggestions.length > 1 ? t('{n} propositions à relire', { n: suggestions.length }) : t('{n} proposition à relire', { n: suggestions.length })}</strong>
            <span className="spacer" />
            <button type="button" className="btn btn-accent btn-sm" onClick={() => accept(suggestions)}>
              {t("Tout ajouter")}
            </button>
          </div>
          <div className="ai-hero__cards">
            {suggestions.map((q, i) => (
              <article key={i} className="ai-suggestion">
                <strong>{q.text}</strong>
                <ul>
                  {q.choices.map((c, j) => (
                    <li key={j} className={c.correct ? 'correct' : ''}>
                      <span className={`ai-letter c${j % 6}`}>{String.fromCharCode(65 + j)}</span>
                      {c.label}
                      {c.correct ? ' ✓' : ''}
                    </li>
                  ))}
                </ul>
                {q.explanation && <p className="muted small">{t("Explication —")}{' '}{q.explanation}</p>}
                {q.source && q.source.pages.length > 0 && (
                  <details className="ai-source">
                    <summary>
                      <span className="ai-source__badge">
                        {q.source.pages.length > 1 ? 'pages' : 'page'} {q.source.pages.join(', ')}
                      </span>
                      {q.source.documentName && <span className="ai-source__doc">{q.source.documentName}</span>}
                    </summary>
                    {q.source.excerpt && <blockquote>« {q.source.excerpt} »</blockquote>}
                  </details>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => accept([q])}>
                  {t("Ajouter")}
                </button>
              </article>
            ))}
          </div>
          {model && <p className="ai-hero__model">{t("Modèle :")}{' '}{model}</p>}
        </div>
      )}
    </section>
  )
}
