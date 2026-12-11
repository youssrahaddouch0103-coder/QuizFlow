import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IMAGE_ACCEPT, imageErrorText, imageUrl, uploadQuestionImage } from '../lib/images'
import { t } from '../lib/i18n'
import './QuestionImage.css'

/**
 * Image d'une question ou d'une réponse. Avec zoomable, un clic l'affiche en grand
 * (utile sur téléphone pour lire un schéma).
 */
export function QuestionImage({ id, alt, variant = 'question', zoomable = false }: {
  id: string
  alt?: string
  variant?: 'question' | 'choice' | 'thumb'
  zoomable?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (broken) return null
  const img = (
    <img
      className={`q-image q-image--${variant}`}
      src={imageUrl(id)}
      alt={alt ?? ''}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setBroken(true)}
    />
  )
  if (!zoomable) return img
  return (
    <>
      <button type="button" className={`q-image-zoom q-image-zoom--${variant}`} onClick={() => setOpen(true)} aria-label={t('Agrandir l’image')}>
        {img}
      </button>
      {open && createPortal(
        <div className="q-image-lightbox" role="dialog" aria-modal="true" aria-label={t('Image')} onClick={() => setOpen(false)}>
          <img src={imageUrl(id)} alt={alt ?? ''} />
          <button type="button" className="q-image-lightbox__close" aria-label={t('Fermer')}>✕</button>
        </div>,
        document.body,
      )}
    </>
  )
}

/**
 * Champ « image » de l'éditeur : ajouter, remplacer ou retirer.
 * compact : petit bouton carré, pour une réponse.
 */
export function ImageField({ imageId, onChange, compact = false, label }: {
  imageId?: string | null
  onChange: (id: string | null) => void
  compact?: boolean
  label: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadQuestionImage(file))
    } catch (e) {
      setError(imageErrorText(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const fileInput = (
    <input ref={input} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
  )

  if (compact) {
    return (
      <span className="image-field image-field--compact">
        {fileInput}
        {imageId ? (
          <span className="image-field__thumb">
            <QuestionImage id={imageId} variant="thumb" />
            <button type="button" className="image-field__remove" onClick={() => onChange(null)} aria-label={t('Retirer l’image')} title={t('Retirer l’image')}>
              ✕
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm image-field__add" disabled={busy} onClick={() => input.current?.click()} aria-label={label} title={label}>
            {busy ? '…' : <ImageIcon />}
          </button>
        )}
        {error && <span className="image-field__error" role="alert">{error}</span>}
      </span>
    )
  }

  return (
    <div className="image-field">
      {fileInput}
      {imageId ? (
        <div className="image-field__preview">
          <QuestionImage id={imageId} alt={label} />
          <div className="image-field__actions">
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? t('Envoi…') : t('Remplacer')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
              {t('Retirer l’image')}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-outline btn-sm image-field__add-wide" disabled={busy} onClick={() => input.current?.click()}>
          <ImageIcon /> {busy ? t('Envoi…') : label}
        </button>
      )}
      {error && <p className="image-field__error" role="alert">{error}</p>}
    </div>
  )
}

export function ImageIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  )
}
