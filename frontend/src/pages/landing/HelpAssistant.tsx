import { useEffect } from 'react'
import { MessageCircleQuestion, X } from 'lucide-react'
import { Logo } from '../../components/ui'
import { t } from '../../lib/i18n'
import Help from './Help'

/**
 * Assistant d'aide de la page d'accueil : un bouton flottant en bas de l'écran
 * ouvre une petite fenêtre où l'on pose ses questions (réponses tirées du guide de QuizFlow).
 */
export default function HelpAssistant({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  return (
    <>
      {open && (
        <section id="aide" className="help-float__panel" role="dialog" aria-label={t('Assistant QuizFlow')}>
          <header className="help-float__head">
            <Logo />
            <div>
              <strong>{t('Assistant QuizFlow')}</strong>
              <small>{t('Réponses tirées du guide d’utilisation')}</small>
            </div>
            <button type="button" className="help-float__close" aria-label={t('Fermer')} onClick={() => onOpenChange(false)}>
              <X size={18} />
            </button>
          </header>
          <div className="help-float__body">
            <Help compact />
          </div>
        </section>
      )}
      <button
        type="button"
        className={`help-float__launcher ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-label={open ? t('Fermer l’assistant') : t('Besoin d’aide ?')}
        onClick={() => onOpenChange(!open)}
      >
        {open ? <X size={22} /> : <MessageCircleQuestion size={22} />}
        {!open && <span>{t('Besoin d’aide ?')}</span>}
      </button>
    </>
  )
}
