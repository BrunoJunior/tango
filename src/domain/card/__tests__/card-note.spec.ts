import { describe, expect, it } from 'vitest'
import { isHistoryNote, NOTE_MAX_LENGTH, personalNote, personalNoteText } from '../card-note.ts'

describe('isHistoryNote', () => {
  it('tells the history kept by the legacy import from a personal note (D54)', () => {
    expect(isHistoryNote('Historique : 5:L- sens 5:Q+')).toBe(true)
    expect(isHistoryNote('confondu avec 入')).toBe(false)
  })
})

describe('personalNote', () => {
  it('is the note of the card that is not its history', () => {
    expect(personalNote(['confondu avec 入', 'Historique : 5:L- sens'])).toBe('confondu avec 入')
  })

  it('is empty without one', () => {
    expect(personalNote(['Historique : 5:L- sens'])).toBe('')
    expect(personalNote([])).toBe('')
  })

  it('joins several by lines, so that saving it again loses none', () => {
    expect(personalNote(['first', 'second'])).toBe('first\nsecond')
  })
})

describe('personalNoteText', () => {
  it('is the typed note without edge spaces, its inner lines kept', () => {
    expect(personalNoteText('  confondu\navec 入 \n')).toBe('confondu\navec 入')
  })

  it('is empty for a blank note, which deletes it', () => {
    expect(personalNoteText(' \n ')).toBe('')
  })

  it(`accepts at most ${NOTE_MAX_LENGTH} characters, edge spaces aside`, () => {
    expect(personalNoteText(` ${'a'.repeat(NOTE_MAX_LENGTH)} `)).toHaveLength(NOTE_MAX_LENGTH)
    expect(() => personalNoteText('a'.repeat(NOTE_MAX_LENGTH + 1))).toThrow(
      new Error('Note : 500 caractères au plus, 501 saisis'),
    )
  })

  it('refuses a note that would be taken for an imported history', () => {
    expect(() => personalNoteText(' Historique : sens')).toThrow(
      new Error('Note : « Historique : » est réservé à l’historique importé'),
    )
  })
})
