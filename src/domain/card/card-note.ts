/**
 * A note attached to a card: the learner's personal note, typed on the correction (D115) or
 * imported from the old progress file, or the history kept verbatim at that import (D54).
 */
export interface CardNote {
  readonly cardKey: string
  readonly text: string
}

/** Longest personal note, counted as the field's `maxlength` counts (D115). */
export const NOTE_MAX_LENGTH = 500

/** Starts the note keeping an imported history (D54): it is shown, never edited (D115). */
export const HISTORY_NOTE_PREFIX = 'Historique : '

export function isHistoryNote(text: string): boolean {
  return text.startsWith(HISTORY_NOTE_PREFIX)
}

/**
 * The personal note among the notes of a card: every note but its history. Only a restored file
 * can hold several: joined by lines, so that saving the field again keeps them all.
 */
export function personalNote(texts: readonly string[]): string {
  return texts.filter((text) => !isHistoryNote(text)).join('\n')
}

/**
 * The typed personal note as saved: without edge spaces, empty to delete it. Throws a French
 * message when it is too long, or when it would be taken for a history after saving.
 */
export function personalNoteText(typed: string): string {
  const text = typed.trim()
  if (text.length > NOTE_MAX_LENGTH) {
    throw new Error(`Note : ${NOTE_MAX_LENGTH} caractères au plus, ${text.length} saisis`)
  }
  if (isHistoryNote(text)) {
    throw new Error(`Note : « ${HISTORY_NOTE_PREFIX.trim()} » est réservé à l’historique importé`)
  }
  return text
}
