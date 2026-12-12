import { useCallback, useEffect, useState, type ClipboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/api'
import { errorMessage, serverText } from '../../lib/uiErrors'
import type { Activity, ActivityType, AiGeneratedQuestion, ChoiceMode, Question, QuestionKind } from '../../api/types'
import { ChoiceLetter, ErrorAlert, PageLoader, StatusBadge } from '../../components/ui'
import { usesChoices } from '../../lib/format'
import AiPanel from './AiPanel'
import ActivitySymbol from '../../components/ActivitySymbol'
import { uiText } from '../../lib/uiText'
import { t } from '../../lib/i18n'
import { saveSlideActivity } from '../../lib/officeActivity'
import { readOfficeView, readSelectedSlide } from '../../lib/officePowerPoint'
import './ActivityEditorPage.css'
import './ActivityEditorPolish.css'
import QuestionNavigator from './QuestionNavigator'
import ActivityInfoDialog from './ActivityInfoDialog'
import { QuestionTypeDrawer, TypeIcon } from './QuestionTypes'
import { QUIZ_TYPES, TYPE_OPTIONS, typeOption, typeValue, type TypeOption } from '../../lib/questionTypes'
import { ImageField } from '../../components/QuestionImage'
import { imageErrorText, pastedImage, uploadQuestionImage } from '../../lib/images'
import './ActivityEditorStudio.css'
import './EditorLayout.css'

const MAX_CHOICES = 6
const MIN_CHOICES = 2

/** Question en cours d'édition : "uid" sert seulement de clé React. */
type DraftChoice = { uid: string; id?: string; label: string; correct: boolean; imageId?: string | null }
type DraftQuestion = {
  uid: string
  id?: string
  text: string
  kind: QuestionKind
  choiceMode: ChoiceMode
  choices: DraftChoice[]
  /** Réponse courte : réponse attendue. */
  expectedAnswer: string
  /** Question notée : explication montrée dans la révision de fin de quiz. */
  explanation: string
  /** Image facultative sous l'énoncé. */
  imageId?: string | null
}


let counter = 0
const uid = () => `tmp-${++counter}`

const emptyQuestion = (kind: QuestionKind = 'CHOIX', choiceMode: ChoiceMode = 'UNIQUE'): DraftQuestion => ({
  uid: uid(),
  text: '',
  kind,
  choiceMode,
  // Choix et classement commencent avec deux lignes ; les autres types n'en ont pas besoin.
  choices: usesChoices(kind)
    ? [
        { uid: uid(), label: '', correct: false },
        { uid: uid(), label: '', correct: false },
      ]
    : [],
  expectedAnswer: '',
  explanation: '',
})

const toDraft = (q: Question): DraftQuestion => ({
  uid: uid(),
  id: q.id,
  text: q.text ?? '',
  kind: q.kind ?? 'CHOIX',
  choiceMode: q.choiceMode,
  choices: q.choices.map((c) => ({ uid: uid(), id: c.id, label: c.label ?? '', correct: c.correct, imageId: c.imageId ?? null })),
  expectedAnswer: q.expectedAnswer ?? '',
  explanation: q.explanation ?? '',
  imageId: q.imageId ?? null,
})

export default function ActivityEditorPage({ inOffice = false, inPane = false, panePath }: { inOffice?: boolean; inPane?: boolean; panePath?: string }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const panel = panePath ?? (inPane ? '/office/panel' : undefined)
  const officeLayout = inOffice || !!panel
  const returnPath = panel ?? (inOffice ? '/office' : '/dashboard')
  const editPrefix = panel ?? (inOffice ? '/office' : '')
  const isNew = !id
  const [params] = useSearchParams()
  // Quiz : questions à choix avec bonnes réponses. Sondage : tous les types de questions.
  // Brainstorming : un sondage qui commence par une question « Idées » (intelligence collective).
  const brainstorm = isNew && params.get('preset') === 'brainstorming'
  const [type, setType] = useState<ActivityType>(brainstorm || params.get('type') === 'SONDAGE' ? 'SONDAGE' : 'QUIZ')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [questions, setQuestions] = useState<DraftQuestion[]>(() => (isNew ? [emptyQuestion(brainstorm ? 'IDEES' : 'CHOIX')] : []))
  const [saved, setSaved] = useState<Activity | null>(null)
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null)
  const activeQuestion = questions.find(q => q.uid === selectedQuestion)?.uid ?? questions[0]?.uid
  // Barre des types : null = fermée ; 'add' = nouvelle question ; sinon uid de la question dont on change le type.
  const [typeDrawer, setTypeDrawer] = useState<'add' | string | null>(null)
  const closeDrawer = useCallback(() => setTypeDrawer(null), [])
  const addQuestion = (option: TypeOption) => {
    const question = emptyQuestion(option.kind, option.mode)
    setQuestions(qs => [...qs, question])
    setSelectedQuestion(question.uid)
    setDirty(true)
    window.setTimeout(() => document.getElementById(`question-${question.uid}`)?.focus(), 300)
  }

  useEffect(() => {
    if (!id) return
    api
      .getActivity(id)
      .then((a) => {
        setSaved(a)
        setTitle(a.title ?? '')
        setDescription(a.description ?? '')
        setType(a.type)
        setQuestions(a.questions.map(toDraft))
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [id])

  const quiz = type === 'QUIZ'
  // Petite fenêtre « titre et description » : ouverte d'office pour une nouvelle activité.
  const [infoOpen, setInfoOpen] = useState(isNew)
  const readOnly = !!saved && (saved.locked || saved.status === 'ARCHIVEE')

  const update = (fn: (qs: DraftQuestion[]) => DraftQuestion[]) => {
    setQuestions(fn)
    setDirty(true)
  }
  const patchQuestion = (quid: string, patch: Partial<DraftQuestion>) =>
    update((qs) => qs.map((q) => (q.uid === quid ? { ...q, ...patch } : q)))

  // Mise à jour fonctionnelle : une image envoyée en arrière-plan n'efface pas ce qui a été tapé entre-temps.
  const setChoice = (q: DraftQuestion, cuid: string, patch: Partial<DraftChoice>) =>
    update((qs) => qs.map((x) => (x.uid === q.uid
      ? { ...x, choices: x.choices.map((c) => (c.uid === cuid ? { ...c, ...patch } : c)) }
      : x)))

  const toggleCorrect = (q: DraftQuestion, cuid: string) => {
    const choices =
      q.choiceMode === 'UNIQUE'
        ? q.choices.map((c) => ({ ...c, correct: c.uid === cuid ? !c.correct : false }))
        : q.choices.map((c) => (c.uid === cuid ? { ...c, correct: !c.correct } : c))
    patchQuestion(q.uid, { choices })
  }

  /** Changement de type depuis la liste : le choix unique et le choix multiple restent deux modes de CHOIX. */
  const setKind = (q: DraftQuestion, value: string) => {
    if (value.startsWith('CHOIX:')) {
      const mode = value.slice(6) as ChoiceMode
      if (q.kind === 'CHOIX') return setMode(q, mode)
      return patchQuestion(q.uid, { kind: 'CHOIX', choiceMode: mode })
    }
    const kind = value as QuestionKind
    // Un classement a besoin d'au moins deux éléments.
    const choices = kind === 'CLASSEMENT' && q.choices.length < MIN_CHOICES
      ? [...q.choices, ...Array.from({ length: MIN_CHOICES - q.choices.length }, () => ({ uid: uid(), label: '', correct: false }))]
      : q.choices
    patchQuestion(q.uid, { kind, choices })
  }

  const setMode = (q: DraftQuestion, mode: ChoiceMode) => {
    let choices = q.choices
    // En passant en choix unique, on ne garde que la première bonne réponse.
    if (mode === 'UNIQUE') {
      let seen = false
      choices = choices.map((c) => {
        if (c.correct && !seen) {
          seen = true
          return c
        }
        return { ...c, correct: false }
      })
    }
    patchQuestion(q.uid, { choiceMode: mode, choices })
  }

  const pickType = (option: TypeOption) => {
    if (typeDrawer === 'add') addQuestion(option)
    else {
      const q = questions.find((x) => x.uid === typeDrawer)
      if (q) setKind(q, option.value)
    }
    setTypeDrawer(null)
  }
  const drawerQuestion = typeDrawer && typeDrawer !== 'add' ? questions.find((x) => x.uid === typeDrawer) : undefined

  /** Capture d'écran collée (Ctrl+V) dans l'énoncé : elle devient l'image de la question. */
  const pasteImage = async (q: DraftQuestion, e: ClipboardEvent) => {
    const file = pastedImage(e.clipboardData)
    if (!file) return
    e.preventDefault()
    setError(null)
    try {
      const imageId = await uploadQuestionImage(file)
      patchQuestion(q.uid, { imageId })
    } catch (err) {
      setError(imageErrorText(err))
    }
  }

  const move = (index: number, delta: number) =>
    update((qs) => {
      const next = [...qs]
      const target = index + delta
      if (target < 0 || target >= next.length) return qs
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })

  const addGenerated = (generated: AiGeneratedQuestion[]) => {
    const drafts: DraftQuestion[] = generated.map((g) => ({
      uid: uid(),
      text: g.text,
      // Question ouverte (brainstorming) : pas de choix, c'est une question « Idées ».
      kind: (g.choices.length === 0 ? 'IDEES' : 'CHOIX') as QuestionKind,
      choiceMode: g.choiceMode,
      choices: g.choices.map((c) => ({ uid: uid(), label: c.label, correct: quiz && c.correct })),
      expectedAnswer: '',
      // L'explication de l'IA (tirée du cours) servira dans la révision de fin de quiz.
      explanation: quiz ? g.explanation ?? '' : '',
    }))
    // Si la seule question existante est vide, on la remplace.
    update((qs) => {
      const onlyEmpty = qs.length === 1 && !qs[0].text.trim() && qs[0].choices.every((c) => !c.label.trim())
      return onlyEmpty ? drafts : [...qs, ...drafts]
    })
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    const body = {
      type,
      title,
      description,
      questions: questions.map((q) => ({
        id: q.id,
        text: q.text,
        kind: q.kind,
        choiceMode: q.choiceMode,
        choices: usesChoices(q.kind)
          ? q.choices.map((c) => ({ id: c.id, label: c.label, correct: quiz && q.kind === 'CHOIX' && c.correct, imageId: q.kind === 'CHOIX' ? c.imageId ?? null : null }))
          : [],
        expectedAnswer: q.kind === 'COURTE' ? q.expectedAnswer : undefined,
        explanation: quiz && (q.kind === 'CHOIX' || q.kind === 'COURTE') ? q.explanation : undefined,
        imageId: q.imageId ?? null,
      })),
    }
    try {
      const selected = inOffice && await readOfficeView() === 'edit' ? await readSelectedSlide().catch(() => null) : null
      const result = isNew ? await api.createActivity(body) : await api.updateActivity(id!, body)
      setSaved(result)
      setQuestions(result.questions.map(toDraft))
      setDirty(false)
      if (inOffice && result.status === 'PRETE') {
        const linked = { id: result.id, title: result.title || t("Sans titre") }
        const savedToSlide = await saveSlideActivity(linked, selected).catch(() => false)
        navigate('/office', { replace: true, state: { linked, savedToSlide } })
        return
      }
      if (panel) {
        navigate(returnPath, { replace: true, state: { previewId: result.id } })
        return
      }
      if (isNew) navigate(`${editPrefix}/activities/${result.id}/edit`, { replace: true })
      if (!title.trim()) {
        // Enregistré en brouillon, mais on montre tout de suite ce qui manque.
        setInfoOpen(true)
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const launch = async () => {
    if (!saved) return
    setBusy(true)
    try {
      const session = await api.launchSession(saved.id)
      navigate(`${editPrefix}/sessions/${session.id}/live`)
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  // Brainstorming (sondage fait de questions « Idées ») : l'IA propose des questions ouvertes.
  const ideasMode = type === 'SONDAGE' && (brainstorm || (questions.length > 0 && questions.every((q) => q.kind === 'IDEES')))

  const canLaunch = saved?.status === 'PRETE' && !dirty
  const launchHint = !saved
    ? null
    : dirty
      ? t("Enregistrez vos modifications pour pouvoir lancer la session.")
      : saved.status === 'BROUILLON'
        ? t("Complétez l’activité (voir ci-dessous) puis enregistrez pour pouvoir la lancer.")
        : null

  /** Amène l'enseignant au champ concerné par une erreur de validation. */
  const goToError = (message: string) => {
    const match = message.match(/^Question (\d+)/)
    if (match) {
      const q = questions[Number(match[1]) - 1]
      if (q) {
        setSelectedQuestion(q.uid)
        window.setTimeout(() => {
          const el = document.getElementById(`question-${q.uid}`)
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          el?.focus()
        }, 50)
      }
      return
    }
    if (/titre/i.test(message)) setInfoOpen(true)
  }

  if (loading) return <PageLoader />

  return (
    <div className={officeLayout ? "stack activity-editor office-editor" : "stack activity-editor editor-v2"} style={{ gap: 20 }}>
      <h1 className="sr-only">{isNew ? (quiz ? uiText.actions.createQuiz : uiText.actions.createPoll) : t("Modifier l’activité")}</h1>
      {(() => {
        const actions = (
          <div className="editor-topbar">
            <Link to={returnPath} className="editor-topbar__back">
              {panel ? t("← Panneau QuizFlow") : inOffice ? t("← Diapositive") : t("← Mes activités")}
            </Link>
            {!officeLayout && (
              <div className="editor-topbar__title">
                <ActivitySymbol kind={quiz ? 'quiz' : 'poll'} />
                <div className="editor-title-bar__text">
                  <strong className={title.trim() ? '' : 'is-missing'}>{title.trim() || t("Sans titre")}</strong>
                  {description.trim() && <span>{description}</span>}
                </div>
                {!readOnly && (
                  <button type="button" className="editor-topbar__rename" onClick={() => setInfoOpen(true)} title={t("Modifier le titre")} aria-label={t("Modifier le titre")}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>
                  </button>
                )}
              </div>
            )}
            <span className="spacer" />
            {saved && <StatusBadge status={saved.status} />}
            {dirty && <span className="badge badge-warning">{t("Non enregistré")}</span>}
            {!readOnly && (
              <button className="btn btn-outline btn-sm" onClick={save} disabled={busy}>
                {busy ? t("Enregistrement…") : inOffice ? t("Enregistrer et associer") : t("Enregistrer")}
              </button>
            )}
            {!officeLayout && saved && saved.status !== 'ARCHIVEE' && (
              <button className="btn btn-primary btn-sm editor-topbar__launch" onClick={launch} disabled={busy || !canLaunch} title={launchHint ?? undefined}>
                {!officeLayout && <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>}
                {uiText.actions.launchSession}
              </button>
            )}
          </div>
        )
        // Barre d'outils de la page : retour, état, Enregistrer et Lancer (en haut de l'éditeur).
        return actions
      })()}
      {saved && saved.status !== 'ARCHIVEE' && launchHint && <p className="editor-launch-hint">{launchHint}</p>}

      <ErrorAlert message={error} />
      {readOnly && (
        <div className="alert alert-warning">
          {saved?.status === 'ARCHIVEE'
            ? t("Cette activité est archivée : restaurez-la depuis le tableau de bord pour la modifier.")
            : t("Cette activité a déjà été utilisée. Dupliquez-la pour la modifier et préserver les résultats existants.")}
        </div>
      )}
      {saved && saved.errors.length > 0 && !readOnly && (
        <div className="alert alert-warning">
          {t("Brouillon enregistré. Complétez les éléments suivants pour lancer la session :")}
          <ul>
            {saved.errors.map((e) => (
              <li key={e}>
                <button type="button" className="editor-error-link" onClick={() => goToError(e)}>
                  {serverText(e)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={`editor-layout ${readOnly ? '' : 'has-side'}`}>
        <QuestionNavigator questions={questions} selected={activeQuestion} onSelect={setSelectedQuestion} onAdd={() => setTypeDrawer('add')} readOnly={readOnly} />
        <fieldset disabled={readOnly} className="stack" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          {officeLayout && <section className="card editor-title-bar">
            <ActivitySymbol kind={quiz ? 'quiz' : 'poll'} />
            <div className="editor-title-bar__text">
              <strong className={title.trim() ? '' : 'is-missing'}>{title.trim() || t("Sans titre")}</strong>
              {description.trim() && <span>{description}</span>}
            </div>
            {!readOnly && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setInfoOpen(true)}>
                {t("Modifier")}
              </button>
            )}
          </section>}

          <div className="editor-questions-heading"><h2>{t("Vos questions")}{' '}<span>{questions.length}</span></h2></div>
          {questions.map((q, qi) => (
            <div key={q.uid} className="card question-card" hidden={q.uid !== activeQuestion}>
              <div className="question-head">
                <span className="question-number">{t('Question {n}', { n: qi + 1 })}</span>
                <span className="spacer" />
                <button type="button" className="qt-chip" onClick={() => setTypeDrawer(q.uid)} aria-label={`Type de la question ${qi + 1} : ${typeOption(typeValue(q.kind, q.choiceMode)).label}. Changer de type`}>
                  <TypeIcon value={typeValue(q.kind, q.choiceMode)} />
                  {typeOption(typeValue(q.kind, q.choiceMode)).label}
                  <small>{t("Changer")}</small>
                </button>
                <button type="button" className="btn btn-ghost btn-sm" title={t("Monter")} onClick={() => move(qi, -1)} disabled={qi === 0}>
                  ↑
                </button>
                <button type="button" className="btn btn-ghost btn-sm" title={t("Descendre")} onClick={() => move(qi, 1)} disabled={qi === questions.length - 1}>
                  ↓
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => update((qs) => qs.filter((x) => x.uid !== q.uid))}>
                  {t("Supprimer")}
                </button>
              </div>
              <div className="stack">
                <label className="editor-field-label" htmlFor={`question-${q.uid}`}>{t("Votre question")}</label>
                <textarea
                  id={`question-${q.uid}`}
                  className="textarea"
                  style={{ minHeight: 60 }}
                  maxLength={500}
                  placeholder={t("Énoncé de la question")}
                  value={q.text}
                  onChange={(e) => patchQuestion(q.uid, { text: e.target.value })}
                  onPaste={(e) => pasteImage(q, e)}
                />
                <ImageField
                  imageId={q.imageId}
                  label={t('Ajouter une image')}
                  onChange={(imageId) => patchQuestion(q.uid, { imageId })}
                />
                {usesChoices(q.kind) && q.choices.map((c, ci) => (
                  <div key={c.uid} className={`choice-row ${quiz && q.kind === 'CHOIX' && c.correct ? 'editor-choice-correct' : ''}`}>
                    <ChoiceLetter index={ci} />
                    <input
                      aria-label={t(q.kind === 'CLASSEMENT' ? 'Élément {n} de la question {q}' : 'Réponse {n} de la question {q}', { n: ci + 1, q: qi + 1 })}
                      className="input"
                      maxLength={200}
                      placeholder={t(q.kind === 'CLASSEMENT' ? 'Élément {n}' : 'Réponse {n}', { n: ci + 1 })}
                      value={c.label}
                      onChange={(e) => setChoice(q, c.uid, { label: e.target.value })}
                    />
                    {q.kind === 'CHOIX' && (
                      <ImageField
                        compact
                        imageId={c.imageId}
                        label={t('Image de la réponse {n}', { n: ci + 1 })}
                        onChange={(imageId) => setChoice(q, c.uid, { imageId })}
                      />
                    )}
                    {quiz && q.kind === 'CHOIX' && (
                      <label className={`correct-toggle ${c.correct ? 'on' : ''}`}>
                        <input type={q.choiceMode === 'UNIQUE' ? 'radio' : 'checkbox'} name={`correct-${q.uid}`} checked={c.correct} onChange={() => toggleCorrect(q, c.uid)} />
                        {t("Bonne réponse")}
                      </label>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title={q.kind === 'CLASSEMENT' ? t("Retirer cet élément") : t("Retirer cette réponse")}
                      disabled={q.choices.length <= MIN_CHOICES}
                      onClick={() => patchQuestion(q.uid, { choices: q.choices.filter((x) => x.uid !== c.uid) })}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {q.kind === 'COURTE' && (
                  <div className="editor-extra">
                    <label className="editor-field-label" htmlFor={`expected-${q.uid}`}>{t('Réponse attendue')}</label>
                    <input
                      id={`expected-${q.uid}`}
                      className="input"
                      maxLength={200}
                      placeholder={t('Ex. l’oxygène')}
                      value={q.expectedAnswer}
                      onChange={(e) => patchQuestion(q.uid, { expectedAnswer: e.target.value })}
                    />
                    <span className="hint">{t('L’IA accepte les synonymes et les petites fautes, et donne un commentaire à chaque étudiant.')}</span>
                  </div>
                )}
                {usesChoices(q.kind) && (
                  <div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={q.choices.length >= MAX_CHOICES}
                      onClick={() => patchQuestion(q.uid, { choices: [...q.choices, { uid: uid(), label: '', correct: false }] })}
                    >
                      {q.kind === 'CLASSEMENT' ? t("+ Ajouter un élément") : t("Ajouter une réponse")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {officeLayout && <button type="button" className="btn btn-outline btn-lg editor-add-question" onClick={() => setTypeDrawer('add')}>
            {t("+ Ajouter une question")}
          </button>}
          {officeLayout && !readOnly && (
            <button type="button" className="btn btn-primary btn-lg editor-save-bottom" onClick={save} disabled={busy}>
              {busy ? t("Enregistrement…") : inOffice ? t("Enregistrer et associer") : t("Enregistrer")}
            </button>
          )}
        </fieldset>

        {!readOnly && (
          <aside className="editor-side" aria-label={t("Assistant IA")}>
            <AiPanel type={type} ideas={ideasMode} onAdd={addGenerated} docked={!officeLayout} />
          </aside>
        )}
      </div>

      <ActivityInfoDialog
        open={infoOpen}
        isNew={isNew && !saved}
        templates={!brainstorm}
        type={type}
        onTemplate={(tpl) => {
          setTitle(tpl.title)
          setDescription(tpl.description)
          setQuestions(tpl.questions.map(toDraft))
          setSelectedQuestion(null)
          setDirty(true)
          setInfoOpen(false)
        }}
        heading={brainstorm ? uiText.actions.createBrainstorm : quiz ? uiText.actions.createQuiz : uiText.actions.createPoll}
        hint={brainstorm ? uiText.activity.brainstormHint : quiz ? uiText.activity.quizHint : uiText.activity.pollHint}
        title={title}
        description={description}
        onSave={(name, desc) => {
          setTitle(name)
          setDescription(desc)
          setDirty(true)
          setInfoOpen(false)
        }}
        onCancel={() => (isNew && !saved && !title.trim() ? navigate(returnPath) : setInfoOpen(false))}
      />
      <QuestionTypeDrawer
        options={quiz ? QUIZ_TYPES : TYPE_OPTIONS}
        open={typeDrawer !== null}
        title={typeDrawer === 'add' ? t("Ajouter une question") : t("Changer le type")}
        current={drawerQuestion ? typeValue(drawerQuestion.kind, drawerQuestion.choiceMode) : undefined}
        onPick={pickType}
        onClose={closeDrawer}
      />
    </div>
  )
}
