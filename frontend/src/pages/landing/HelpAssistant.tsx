import { useEffect, useRef } from 'react'
import { Bot, X } from 'lucide-react'
import { t } from '../../lib/i18n'
import Help from './Help'

/**
 * Assistant d'aide de la page d'accueil : un bouton flottant en bas de l'écran
 * ouvre une petite fenêtre où l'on pose ses questions (réponses tirées du guide de QuizFlow).
 */
export default function HelpAssistant({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = useRef<HTMLButtonElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus(); else launcher.current?.focus() }
  }, [open, onOpenChange])

  return (
    <>
      {open && (
        <section id="aide" className="help-float__panel" role="dialog" aria-labelledby="help-assistant-title" aria-describedby="help-assistant-description">
          <header className="help-float__head">
            <span className="help-float__identity" aria-hidden="true"><Bot size={24} strokeWidth={1.8} /></span>
            <div>
              <strong id="help-assistant-title">{t('Assistant QuizFlow')}</strong>
              <small id="help-assistant-description">{t('Réponses rapides et assistance.')}</small>
            </div>
            <button ref={close} type="button" className="help-float__close" aria-label={t('Fermer')} onClick={() => onOpenChange(false)}>
              <X size={18} />
            </button>
          </header>
          <div className="help-float__body">
            <Help compact />
          </div>
        </section>
      )}
      <button
        ref={launcher}
        type="button"
        aria-controls="aide"
        aria-haspopup="dialog"
        className={`help-float__launcher ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-label={open ? t('Fermer l’assistant') : t('Besoin d’aide ?')}
        onClick={() => onOpenChange(!open)}
      >
        <Bot size={25} strokeWidth={1.8} />
      </button>
    </>
  )
}
