import { useState } from 'react'

export type AppId = 'powerpoint' | 'teams' | 'meet'

/** Repli quand le logo officiel n'est pas (encore) dans public/logos : une tuile à l'initiale. */
const FALLBACK: Record<AppId, [string, string]> = {
  powerpoint: ['P', '#c43e1c'],
  teams: ['T', '#5b5fc7'],
  meet: ['M', '#00832d'],
}

const SOURCES = (app: AppId) => [`/logos/${app}.png`, `/logos/${app}.svg`]

/**
 * Logo officiel d’une application, lu depuis public/logos/<app>.png (ou .svg).
 * Si le fichier n'existe pas, une tuile neutre à l'initiale est affichée à la place.
 */
export default function AppLogo({ app, size = 40, name, decorative = false }: { app: AppId; size?: number; name: string; decorative?: boolean }) {
  const [attempt, setAttempt] = useState(0)
  const sources = SOURCES(app)
  if (attempt < sources.length) {
    return (
      <img
        className="app-logo"
        src={sources[attempt]}
        width={size}
        height={size}
        alt={decorative ? '' : name}
        aria-hidden={decorative || undefined}
        onError={() => setAttempt((a) => a + 1)}
        style={{ display: 'block', flex: 'none', width: size, height: size, objectFit: 'contain' }}
      />
    )
  }
  const [letter, color] = FALLBACK[app]
  return (
    <span
      className="app-logo app-logo--fallback"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        flex: 'none',
        width: size,
        height: size,
        background: color,
        color: '#fff',
        fontWeight: 800,
        fontSize: size * 0.48,
        borderRadius: size * 0.22,
      }}
    >
      {letter}
    </span>
  )
}
