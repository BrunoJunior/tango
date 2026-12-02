import type { Status } from '../../application/session.ts'

/** The status of an item as its sheet shows it (regles.md §11). */
export const STATUS_LABELS: Readonly<Record<Status, string>> = {
  new: 'nouveau',
  seen: 'vu',
  inProgress: 'en cours',
  known: 'connu',
  mastered: 'assimilé',
}
