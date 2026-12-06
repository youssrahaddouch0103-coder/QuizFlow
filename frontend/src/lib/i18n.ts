/**
 * Langues du site : français (langue de départ), anglais et arabe (écrit de droite à gauche).
 *
 * Le texte français sert de clé : t('Nouveau quiz') renvoie la traduction de la langue choisie,
 * ou le français s'il n'y a pas encore de traduction. Variables : t('{n} questions', { n: 3 }).
 * Les dictionnaires sont dans src/locales ; `npm run i18n:check` liste les textes non traduits.
 */
import { useSyncExternalStore } from 'react'
import ar from '../locales/ar'
import en from '../locales/en'

export type Lang = 'fr' | 'en' | 'ar'
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ar', label: 'العربية', short: 'ع' },
]

const KEY = 'qf-lang'
const dictionaries: Record<Lang, Record<string, string> | null> = { fr: null, en, ar }
const listeners = new Set<() => void>()

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'fr' || saved === 'en' || saved === 'ar') return saved
  } catch {
    /* stockage indisponible */
  }
  const browser = (typeof navigator !== 'undefined' ? navigator.language : 'fr').slice(0, 2)
  return browser === 'ar' || browser === 'en' ? browser : 'fr'
}

let current: Lang = detect()

function apply() {
  document.documentElement.lang = current
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr'
}

export function getLang(): Lang {
  return current
}

export function setLang(lang: Lang) {
  current = lang
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    /* le choix ne sera pas retenu */
  }
  apply()
  listeners.forEach((l) => l())
}

/** À appeler une fois au démarrage. */
export function initLang() {
  apply()
}

/** Traduit un texte français dans la langue choisie. */
export function t(fr: string, vars?: Record<string, string | number>): string {
  const text = dictionaries[current]?.[fr] ?? fr
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text
}

/** Pluriel simple : t1 au singulier (n = 0 ou 1 en français), tn au pluriel. */
export function tn(n: number, one: string, many: string, vars?: Record<string, string | number>): string {
  return t(n <= 1 ? one : many, { n, ...vars })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Langue courante ; le composant est redessiné quand elle change. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang)
}

/** Format des dates et des nombres selon la langue (chiffres occidentaux aussi en arabe). */
export function locale(): string {
  return current === 'ar' ? 'ar-MA-u-nu-latn' : current === 'en' ? 'en-GB' : 'fr-FR'
}

const proxies = new WeakMap<object, object>()

/**
 * Pour les listes et tables de libellés déclarées une fois (hors des composants) : chaque texte est
 * traduit au moment où on le lit, donc toujours dans la langue choisie.
 */
export function translated<T extends object>(value: T): T {
  const hit = proxies.get(value)
  if (hit) return hit as T
  const proxy = new Proxy(value, {
    get(target, key, receiver) {
      const v = Reflect.get(target, key, receiver)
      if (typeof v === 'string') return t(v)
      return v && typeof v === 'object' ? translated(v) : v
    },
  })
  proxies.set(value, proxy)
  return proxy as T
}
