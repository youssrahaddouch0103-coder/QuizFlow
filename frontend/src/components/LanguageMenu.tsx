import { useEffect, useRef, useState } from 'react'
import { LANGS, setLang, t, useLang } from '../lib/i18n'
import ThemeToggle from './ThemeToggle'

/** Choix de la langue du site (retenu dans le navigateur). */
export default function LanguageMenu() {
  const lang = useLang()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const currentLang = LANGS.find((l) => l.code === lang) ?? LANGS[0]
  return (
    <div className="lang-menu" ref={box}>
      <button type="button" className="lang-menu__button" aria-haspopup="listbox" aria-expanded={open} aria-label={t('Langue : {lang}', { lang: currentLang.label })} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
        </svg>
        <span>{currentLang.short}</span>
      </button>
      {open && (
        <ul className="lang-menu__list" role="listbox" aria-label={t('Langue')}>
          {LANGS.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === lang}
                lang={l.code}
                onClick={() => {
                  setLang(l.code)
                  setOpen(false)
                }}
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Langue et thème, en haut à droite des pages sans barre (connexion, rejoindre, diapositive). */
export function CornerTools() {
  return (
    <div className="corner-tools">
      <LanguageMenu />
      <ThemeToggle />
    </div>
  )
}
