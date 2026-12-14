import { Ban, ChartColumn, Check, Clock, Flag, Hand, PartyPopper, ThumbsUp, X, type LucideIcon } from 'lucide-react'

/** Grande pastille d'état sur l'écran du participant (attente, réponse envoyée, correction…). */
export type StatusTone = 'ready' | 'sent' | 'right' | 'partial' | 'wrong' | 'none' | 'stats' | 'end' | 'cancel'

const ICONS: Record<StatusTone, LucideIcon> = {
  ready: Hand,
  sent: Check,
  right: PartyPopper,
  partial: ThumbsUp,
  wrong: X,
  none: Clock,
  stats: ChartColumn,
  end: Flag,
  cancel: Ban,
}

export default function StatusIcon({ tone, size = 30, small = false }: { tone: StatusTone; size?: number; small?: boolean }) {
  const Icon = ICONS[tone]
  return (
    <span className={`status-icon status-icon--${tone}${small ? ' status-icon--sm' : ''}`} aria-hidden="true">
      <Icon size={size} />
    </span>
  )
}
