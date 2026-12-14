import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ActivityType } from '../../api/types'
import { t } from '../../lib/i18n'
import { templates, type Template } from '../../lib/templates'

/**
 * Petite fenêtre : titre et description de l'activité (à la création, puis via « Modifier »).
 * À la création, on peut aussi partir d'un modèle prêt à l'emploi.
 */
export default function ActivityInfoDialog({ open, isNew, type, heading, hint, title, description, onSave, onTemplate, onCancel, templates: withTemplates = true }: {
  open: boolean
  isNew: boolean
  /** Proposer des modèles à la création (pas pour un brainstorming, qui part d'une question « Idées »). */
  templates?: boolean
  type: ActivityType
  heading: string
  hint?: string
  title: string
  description: string
  onSave: (title: string, description: string) => void
  onTemplate: (template: Template) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(title)
  const [desc, setDesc] = useState(description)
  const titleRef = useRef<HTMLInputElement>(null)

  // À chaque ouverture, on repart des valeurs actuelles de l'activité.
  useEffect(() => {
    if (!open) return
    setName(title)
    setDesc(description)
    window.setTimeout(() => titleRef.current?.focus(), 30)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onSave(name.trim(), desc.trim())
  }

  return (
    <div className="info-dialog__backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="info-dialog" role="dialog" aria-modal="true" aria-labelledby="info-dialog-title" onSubmit={submit}>
        <h2 id="info-dialog-title">{isNew ? heading : t('Informations de l’activité')}</h2>
        {hint && <p className="muted small">{hint}</p>}
        <div className="field">
          <label htmlFor="info-title">{t('Titre')}</label>
          <input id="info-title" ref={titleRef} className="input" maxLength={200} required value={name} placeholder={t('Ex. Chapitre 3 : la photosynthèse')} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="info-desc">{t('Description (facultative)')}</label>
          <textarea id="info-desc" className="textarea" rows={2} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </div>
        <div className="info-dialog__actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t('Annuler')}
          </button>
          <button className="btn btn-primary" disabled={!name.trim()}>
            {isNew ? t('Créer') : t('Valider')}
          </button>
        </div>

        {isNew && withTemplates && (
          <section className="info-dialog__templates" aria-labelledby="info-templates-title">
            <h3 id="info-templates-title">{t('Ou partez d’un modèle')}</h3>
            <div className="template-list">
              {templates(type).map((tpl) => (
                <button key={tpl.id} type="button" className="template-card" onClick={() => onTemplate(tpl)}>
                  <span className="template-card__icon" aria-hidden="true"><tpl.icon size={20} /></span>
                  <span className="template-card__text">
                    <strong>{tpl.title}</strong>
                    <small>{tpl.description}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </form>
    </div>
  )
}
