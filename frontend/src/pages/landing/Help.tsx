import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../api/api'
import { getLang, t } from '../../lib/i18n'
import { ChevronRight, CirclePlay, Download, Flame, Languages, Lock, Presentation, Search, SendHorizontal, SquarePen, type LucideIcon } from 'lucide-react'
import './Help.css'

/**
 * Aide de la page d'accueil : le visiteur pose sa question, l'assistant IA répond à partir du guide
 * de QuizFlow. Les questions fréquentes restent proposées en un clic ; si l'IA est indisponible,
 * leur réponse écrite à l'avance est affichée.
 */
const SUGGESTIONS: [LucideIcon, string, string][] = [
  [CirclePlay, 'Comment rejoindre une session ?', 'Scannez le QR code affiché par l’animateur, ou entrez le code à 6 caractères en haut de cette page. Aucun compte n’est nécessaire.'],
  [Download, 'Faut-il installer une application ?', 'Non. Tout se passe dans le navigateur, sur téléphone comme sur ordinateur.'],
  [SquarePen, 'Comment créer ma première activité ?', 'Créez un compte, puis cliquez sur « + Créer » : quiz, sondage ou brainstorming. L’IA peut proposer les questions à partir d’un sujet, d’un texte ou d’un PDF.'],
  [Presentation, 'Comment l’utiliser dans PowerPoint, Teams ou Meet ?', 'Installez d’abord l’intégration depuis le menu de gauche. Dans Mes activités, ouvrez ensuite le menu ⋯ de votre activité pour la présenter dans PowerPoint, Teams ou Meet.'],
  [Lock, 'Les réponses sont-elles anonymes ?', 'Les sondages et les brainstormings sont anonymes. Dans un quiz, seul le pseudo choisi par le participant apparaît au classement.'],
  [Languages, 'Dans quelles langues ?', 'Français, anglais et arabe. Chaque participant choisit sa langue, et les idées peuvent être traduites en direct.'],
]

type Exchange = { id: number; question: string; answer?: string; found?: boolean; failed?: boolean }

/** Texte de l'assistant : paragraphes et listes « - ». */
function Answer({ text }: { text: string }) {
  const blocks = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  const items: (string | string[])[] = []
  for (const line of blocks) {
    if (/^[-•]\s+/.test(line)) {
      const last = items[items.length - 1]
      const item = line.replace(/^[-•]\s+/, '')
      if (Array.isArray(last)) last.push(item)
      else items.push([item])
    } else {
      items.push(line)
    }
  }
  return (
    <>
      {items.map((block, i) =>
        Array.isArray(block) ? (
          <ul key={i}>
            {block.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{block}</p>
        ),
      )}
    </>
  )
}

export default function Help({ compact = false }: { compact?: boolean }) {
  const [question, setQuestion] = useState('')
  const [thread, setThread] = useState<Exchange[]>([])
  const [busy, setBusy] = useState(false)
  const counter = useRef(0)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (thread.length) end.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [thread])

  const ask = async (text: string, fallback?: string) => {
    const q = text.trim()
    if (q.length < 3 || busy) return
    const id = ++counter.current
    setQuestion('')
    setBusy(true)
    setThread((prev) => [...prev.slice(-3), { id, question: q }])
    const update = (patch: Partial<Exchange>) => setThread((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)))
    try {
      const res = await api.help(q, getLang())
      if (res.found && res.answer) update({ answer: res.answer, found: true })
      else if (fallback) update({ answer: fallback, found: true })
      else update({ answer: res.answer, found: false })
    } catch {
      update(fallback ? { answer: fallback, found: true } : { failed: true })
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void ask(question)
  }

  return (
    <div className={`help-ai ${compact ? 'help-ai--compact' : ''}`}>
      <form className="help-ai__ask" onSubmit={submit}>
        <span className="help-ai__spark" aria-hidden="true">
          <Search size={18} />
        </span>
        <input
          className="help-ai__input"
          value={question}
          maxLength={300}
          placeholder={t('Posez votre question sur QuizFlow…')}
          aria-label={t('Votre question')}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button className="help-ai__send" disabled={busy || question.trim().length < 3} aria-label={t('Envoyer')}>
          <SendHorizontal size={18} aria-hidden="true" />
        </button>
      </form>

      {thread.length > 0 && (
        <div className="help-ai__thread" aria-live="polite">
          {thread.map((e) => (
            <div key={e.id} className="help-ai__exchange">
              <p className="help-ai__q">{e.question}</p>
              <div className={`help-ai__a ${e.found === false || e.failed ? 'is-muted' : ''}`}>
                <span className="help-ai__avatar" aria-hidden="true">
                  Q
                </span>
                <div className="help-ai__text">
                  {e.failed ? (
                    <p>{t('L’assistant est indisponible pour le moment. Réessayez dans un instant.')}</p>
                  ) : e.answer === undefined ? (
                    <span className="help-ai__typing" aria-label={t('L’assistant écrit…')}>
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : e.found === false ? (
                    <p>{e.answer || t('Je n’ai pas trouvé la réponse dans le guide de QuizFlow. Essayez de reformuler votre question.')}</p>
                  ) : (
                    <Answer text={e.answer} />
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
      )}

      <details className="help-ai__suggest" open={thread.length === 0}>
        <summary><Flame size={18} aria-hidden="true" />{thread.length ? t('Autres questions fréquentes') : t('Questions fréquentes')}</summary>
        <div className="help-ai__chips">
          {SUGGESTIONS.slice(0, compact ? 4 : undefined).map(([Icon, q, fallback]) => (
            <button key={q} type="button" className="help-ai__chip" disabled={busy} onClick={() => void ask(t(q), t(fallback))}>
              <Icon size={16} aria-hidden="true" />
              <span>{t(q)}</span>
              <ChevronRight className="help-ai__chevron" size={15} aria-hidden="true" />
            </button>
          ))}
        </div>
      </details>
      {compact && <details className="help-ai__more"><summary>{t('Autres questions')}</summary><div className="help-ai__chips">{SUGGESTIONS.slice(4).map(([Icon, q, fallback]) => <button key={q} type="button" className="help-ai__chip" disabled={busy} onClick={() => void ask(t(q), t(fallback))}><Icon size={16} aria-hidden="true" /><span>{t(q)}</span><ChevronRight className="help-ai__chevron" size={15} aria-hidden="true" /></button>)}</div></details>}
      <p className={`help-ai__note ${compact ? 'sr-only' : ''}`}>{t('Réponses générées par l’IA à partir du guide de QuizFlow.')}</p>
    </div>
  )
}
