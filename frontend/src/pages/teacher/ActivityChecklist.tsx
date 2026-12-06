import { t } from '../../lib/i18n'
type ChecklistQuestion = {
  text: string
  choiceMode: string
  choices: { label: string; correct: boolean }[]
}

export default function ActivityChecklist({ title, questions, quiz }: {
  title: string
  questions: ChecklistQuestion[]
  quiz: boolean
}) {
  const hasQuestions = questions.length > 0
  const items = [
    { label: t("Un titre pour votre activité"), done: !!title.trim() },
    { label: t("Des questions rédigées"), done: hasQuestions && questions.every(q => q.text.trim()) },
    { label: t("2 à 6 choix remplis par question"), done: hasQuestions && questions.every(q => q.choices.length >= 2 && q.choices.length <= 6 && q.choices.every(c => c.label.trim())) },
    ...(quiz ? [{ label: t("Les bonnes réponses indiquées"), done: hasQuestions && questions.every(q => q.choiceMode === 'UNIQUE' ? q.choices.filter(c => c.correct).length === 1 : q.choices.some(c => c.correct)) }] : []),
  ]
  return (
    <section className="card editor-checklist" aria-label={t("Préparation de l’activité")}>
      <h3>{t("Avant de lancer")}</h3>
      <ul>
        {items.map(item => <li key={item.label} className={item.done ? 'is-complete' : ''}>
          <span className="editor-check-mark" aria-hidden="true">{item.done ? '✓' : '·'}</span>
          <span>{item.label}<span className="editor-check-status">{item.done ? t("Complété") : t("À compléter")}</span></span>
        </li>)}
      </ul>
    </section>
  )
}
