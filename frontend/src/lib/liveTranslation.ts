/**
 * Public multilingue : appliquer une traduction (question, réponses proposées, idées, questions du public,
 * textes libres, synthèse) aux données affichées. Les identifiants ne changent jamais : on répond et on vote
 * toujours sur les mêmes éléments, seule la langue affichée change.
 */
import { useEffect, useState } from 'react'
import type { LiveStats, PlayerState, TranslationView } from '../api/types'

/** true si au moins un texte affiché change avec la traduction. */
export function changesSomething(tr: TranslationView | null, state: { question?: { text: string; choices: { id: string; label: string }[] } | null; contributions?: { id: string; text: string }[] | null; synthesis?: string | null } | null): boolean {
  if (!tr || !state) return false
  const q = state.question
  if (q && tr.text && tr.text !== q.text) return true
  if (q?.choices.some((c) => tr.choices[c.id] && tr.choices[c.id] !== c.label)) return true
  if (state.contributions?.some((c) => tr.contributions[c.id] && tr.contributions[c.id] !== c.text)) return true
  return !!(state.synthesis && tr.synthesis && tr.synthesis !== state.synthesis)
}

/** État du téléphone affiché dans la langue du participant. */
export function translatePlayerState(state: PlayerState, tr: TranslationView | null): PlayerState {
  const q = state.question
  if (!tr || !q || tr.questionId !== q.id) return state
  return {
    ...state,
    question: {
      ...q,
      text: tr.text || q.text,
      choices: q.choices.map((c) => ({ ...c, label: tr.choices[c.id] || c.label })),
    },
    contributions: state.contributions?.map((c) => ({ ...c, text: tr.contributions[c.id] || c.text })),
    synthesis: state.synthesis ? tr.synthesis || state.synthesis : state.synthesis,
  }
}

/** Statistiques de l'animateur avec les échanges du public traduits. */
export function translateStats(stats: LiveStats | undefined, tr: TranslationView | null): LiveStats | undefined {
  if (!stats || !tr || tr.questionId !== stats.questionId) return stats
  return {
    ...stats,
    contributions: stats.contributions?.map((c) => ({ ...c, text: tr.contributions[c.id] || c.text })),
    texts: stats.texts?.map((x) => tr.texts[x] || x),
    synthesis: stats.synthesis ? tr.synthesis || stats.synthesis : stats.synthesis,
  }
}

/**
 * Demande la traduction quand la question, la langue ou les échanges changent (avec un court délai,
 * pour regrouper les idées qui arrivent en rafale). key = null : pas de traduction.
 */
export function useLiveTranslation(key: string | null, fetcher: () => Promise<TranslationView>): TranslationView | null {
  const [result, setResult] = useState<{ key: string; view: TranslationView } | null>(null)
  useEffect(() => {
    if (key === null) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      fetcher()
        .then((view) => !cancelled && setResult({ key, view }))
        .catch(() => {
          /* traduction indisponible : on garde les textes d'origine */
        })
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // fetcher change à chaque rendu : seule la clé décide d'un nouvel appel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return result?.key === key ? result.view : null
}
