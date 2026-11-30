import type { Card } from './card.ts'

/** Learning status of an item, computed from its card (regles.md §11). */
export type Status = 'new' | 'seen' | 'inProgress' | 'known' | 'mastered'

const KNOWN_STABILITY_DAYS = 7
const MASTERED_STABILITY_DAYS = 21

/** Rules evaluated top-down, the first that applies wins; an item never answered has no card. */
export function cardStatus(card: Card | undefined): Status {
  if (card === undefined) return 'new'
  if (card.lastRating === 'Again') return 'seen'
  if (card.stability < KNOWN_STABILITY_DAYS) return 'inProgress'
  if (card.stability < MASTERED_STABILITY_DAYS) return 'known'
  return 'mastered'
}

export function isKnownOrBetter(status: Status): boolean {
  return status === 'known' || status === 'mastered'
}
