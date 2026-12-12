import type { QuestionKind } from '../../api/types'
import { kindLabel, usesChoices } from '../../lib/format'
import { t } from '../../lib/i18n'

type QuestionSummary = { uid: string; text: string; kind: QuestionKind; choices: { label: string }[] }

export default function QuestionNavigator({ questions, selected, onSelect, onAdd, readOnly }: {
  questions: QuestionSummary[]
  selected?: string
  onSelect: (id: string) => void
  onAdd: () => void
  readOnly: boolean
}) {
  return <nav className="question-navigator" aria-label={t("Questions de l’activité")}>
    <div className="question-nav-heading"><strong>{t("Questions")}</strong><span>{questions.length}</span></div>
    <ol>
      {questions.map((q, index) => <li key={q.uid}>
        <button className="question-thumbnail" aria-current={q.uid === selected ? 'step' : undefined} onClick={() => onSelect(q.uid)}>
          <span className="question-thumbnail-number">{String(index + 1).padStart(2, '0')}</span>
          <span className="question-thumbnail-title">{q.text.trim() || t("Nouvelle question")}</span>
          {usesChoices(q.kind) && <span className="question-thumbnail-answers" aria-hidden="true">{q.choices.map((_, i) => <i key={i} />)}</span>}
          <span className="question-thumbnail-caption">
            {q.kind === 'CHOIX' ? t('{n} réponses proposées', { n: q.choices.length }) : q.kind === 'CLASSEMENT' ? t('Classement · {n} éléments', { n: q.choices.length }) : kindLabel[q.kind]}
          </span>
        </button>
      </li>)}
    </ol>
    {!readOnly && <button className="btn btn-outline question-nav-add" onClick={onAdd}>{t("+ Ajouter une question")}</button>}
  </nav>
}
