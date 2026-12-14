import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { ContributionView, GradedAnswer, QuestionKind, RankItem, RatingStats, WordCount } from '../api/types'
import { t, translated } from '../lib/i18n'
import './KindResults.css'

/** Résultats d'une question qui n'est pas à choix : nuage de mots, textes, note, classement, contributions. */
export interface KindData {
  words?: WordCount[] | null
  texts?: string[] | null
  rating?: RatingStats | null
  ranking?: RankItem[] | null
  contributions?: ContributionView[] | null
  graded?: GradedAnswer[] | null
  /** Réponse courte : réponse attendue (affichée à l'enseignant). */
  expectedAnswer?: string | null
  /** Question « Idées » : résumé de la dernière synthèse de l'IA. */
  synthesis?: string | null
}

export function KindResults({ kind, data, onModerate, onSynthesize, synthesizing = false }: {
  kind: QuestionKind
  data: KindData
  /** Écran de l'enseignant : marquer une contribution comme traitée, ou la masquer. */
  onModerate?: (id: string, change: { done?: boolean; hidden?: boolean }) => void
  /** Écran de l'enseignant, question « Idées » : demander une synthèse à l'IA. */
  onSynthesize?: () => void
  synthesizing?: boolean
}) {
  switch (kind) {
    case 'NUAGE':
      return <WordCloud words={data.words ?? []} />
    case 'TEXTE':
      return <TextList texts={data.texts ?? []} />
    case 'NOTE':
      return <RatingView rating={data.rating} />
    case 'CLASSEMENT':
      return <RankingView ranking={data.ranking ?? []} />
    case 'COURTE':
      return <GradedList items={data.graded ?? []} expected={data.expectedAnswer} />
    case 'QR':
      return <ContributionList items={data.contributions ?? []} onModerate={onModerate} />
    case 'IDEES':
      return (
        <div className="kind-ideas">
          {(onSynthesize || data.synthesis) && (
            <SynthesisPanel
              summary={data.synthesis}
              ideaCount={(data.contributions ?? []).filter((c) => !c.hidden && !c.mergedInto).length}
              onSynthesize={onSynthesize}
              busy={synthesizing}
            />
          )}
          <ContributionList items={data.contributions ?? []} onModerate={onModerate} />
        </div>
      )
    default:
      return null
  }
}

const Empty = () => <p className="kind-empty">{t('Aucune réponse pour le moment.')}</p>

function WordCloud({ words }: { words: WordCount[] }) {
  if (words.length === 0) return <div className="kind-card"><Empty /></div>
  const max = Math.max(...words.map((w) => w.count))
  // Ordre alterné (gros mots au centre) pour un nuage plus équilibré.
  const shown = words.slice(0, 60)
  const arranged = shown.map((_, i) => shown[i % 2 === 0 ? i / 2 : shown.length - 1 - (i - 1) / 2])
  return (
    <div className="kind-card word-cloud" aria-label={t("Nuage de mots")}>
      {arranged.map((w, i) => {
        const size = 0.95 + 2.1 * (w.count / max)
        return (
          <span key={w.text} className="word-cloud__word" style={{ fontSize: `${size}rem`, color: `var(--c${i % 6})` }} title={`${w.count} réponse(s)`}>
            {w.text}
          </span>
        )
      })}
    </div>
  )
}

function TextList({ texts }: { texts: string[] }) {
  if (texts.length === 0) return <div className="kind-card"><Empty /></div>
  return (
    <ul className="kind-texts">
      {texts.map((t, i) => (
        <li key={`${i}-${t}`}>{t}</li>
      ))}
    </ul>
  )
}

function RatingView({ rating }: { rating?: RatingStats | null }) {
  const dist = rating?.distribution ?? {}
  const counts = [5, 4, 3, 2, 1].map((v) => ({ v, n: Number(dist[String(v)] ?? 0) }))
  const total = counts.reduce((a, b) => a + b.n, 0)
  const avg = rating?.average
  return (
    <div className="kind-card rating-view">
      <div className="rating-view__avg">
        <strong>{avg === null || avg === undefined ? '–' : avg.toFixed(1).replace('.', ',')}</strong>
        <span aria-hidden="true">★</span>
        <small>{t("sur 5")}</small>
      </div>
      <div className="rating-view__bars">
        {counts.map(({ v, n }) => (
          <div key={v} className="rating-view__row">
            <span>{v} ★</span>
            <div className="rating-view__track">
              <div style={{ width: `${total ? (100 * n) / total : 0}%` }} />
            </div>
            <span>{n}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function RankingView({ ranking }: { ranking: RankItem[] }) {
  return (
    <ol className="kind-ranking">
      {ranking.map((r, i) => (
        <li key={r.choiceId}>
          <span className="kind-ranking__pos">{i + 1}</span>
          <span className="kind-ranking__label">{r.label}</span>
          <small>{r.averagePosition === null || r.averagePosition === undefined ? '–' : t('position moyenne {p}', { p: r.averagePosition.toFixed(1) })}</small>
        </li>
      ))}
    </ol>
  )
}

/** Intelligence collective : bouton de synthèse (enseignant) et résumé de l'IA. */
function SynthesisPanel({ summary, ideaCount, onSynthesize, busy }: {
  summary?: string | null
  ideaCount: number
  onSynthesize?: () => void
  busy: boolean
}) {
  return (
    <section className="kind-synthesis" aria-label={t('Intelligence collective')}>
      <div className="kind-synthesis__head">
        <span className="kind-synthesis__icon" aria-hidden="true"><Sparkles size={18} /></span>
        <div>
          <strong>{t('Intelligence collective')}</strong>
          {onSynthesize && <small>{t('L’IA regroupe les idées proches en propositions que le public peut voter.')}</small>}
        </div>
        {onSynthesize && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onSynthesize} disabled={busy || ideaCount < 2}
            title={ideaCount < 2 ? t('Il faut au moins deux idées pour faire une synthèse') : undefined}>
            {busy ? t('Synthèse en cours…') : summary ? t('Nouvelle synthèse') : t('Synthèse IA')}
          </button>
        )}
      </div>
      {summary && <p className="kind-synthesis__summary">{summary}</p>}
    </section>
  )
}

function ContributionList({ items, onModerate }: { items: ContributionView[]; onModerate?: KindResultsModerate }) {
  // Les idées regroupées par une synthèse sont rangées sous la proposition qui les remplace.
  const top = items.filter((c) => !c.mergedInto)
  if (top.length === 0) return <div className="kind-card"><Empty /></div>
  return (
    <ul className="kind-contributions">
      {top.map((c) => (
        <li key={c.id} className={`${c.done ? 'is-done' : ''} ${c.hidden ? 'is-hidden' : ''} ${c.sourceCount ? 'is-synthesis' : ''}`}>
          <span className="kind-contributions__votes">▲ {c.votes}</span>
          <span className="kind-contributions__text">
            {c.sourceCount ? <span className="kind-synthesis-badge"><Sparkles size={12} /> {t('Synthèse de {n} idées', { n: c.sourceCount })}</span> : null}
            {c.text}
            <MergedSources items={items} parentId={c.id} />
          </span>
          {onModerate && (
            <span className="kind-contributions__actions">
              <button type="button" className="btn btn-sm btn-outline" onClick={() => onModerate(c.id, { done: !c.done })}>
                {c.done ? t("Rouvrir") : t("Marquer comme traitée")}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onModerate(c.id, { hidden: !c.hidden })}>
                {c.hidden ? t("Afficher") : t("Masquer")}
              </button>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Vue enseignant : les idées d'origine d'une proposition de synthèse, repliées. */
function MergedSources({ items, parentId }: { items: ContributionView[]; parentId: string }) {
  const [open, setOpen] = useState(false)
  const sources = items.filter((x) => x.mergedInto === parentId)
  if (sources.length === 0) return null
  return (
    <span className="kind-merged">
      <button type="button" className="kind-merged__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? t('Masquer les idées regroupées') : t('Voir les idées regroupées ({n})', { n: sources.length })}
      </button>
      {open && (
        <ul>
          {sources.map((x) => (
            <li key={x.id}>{x.text}</li>
          ))}
        </ul>
      )}
    </span>
  )
}

const VERDICT_LABEL = translated({ JUSTE: 'Juste', PARTIEL: 'Partiel', FAUX: 'Faux' } as const)

/** Réponse courte : réponses regroupées avec le verdict de l'IA. */
function GradedList({ items, expected }: { items: GradedAnswer[]; expected?: string | null }) {
  return (
    <div className="kind-graded">
      {expected && (
        <p className="kind-graded__expected">
          <small>{t('Réponse attendue')}</small> {expected}
        </p>
      )}
      {items.length === 0 ? (
        <div className="kind-card"><Empty /></div>
      ) : (
        <ul className="kind-graded__list">
          {items.map((g) => (
            <li key={g.text} className={`is-${(g.verdict ?? 'pending').toLowerCase()}`}>
              <span className="kind-graded__text">{g.text}</span>
              {g.count > 1 && <span className="kind-graded__count">× {g.count}</span>}
              <span className="kind-graded__verdict">{g.verdict ? VERDICT_LABEL[g.verdict] : t('À corriger')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type KindResultsModerate = (id: string, change: { done?: boolean; hidden?: boolean }) => void
