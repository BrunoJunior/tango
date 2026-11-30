import type { FuriganaSegment } from './furigana.ts'
import type { Word } from './word.ts'

/** What the `jp_fr` question shows of a word (D65). */
export interface QuestionForm {
  /** The form to read; a segment carries furigana only for a non-jōyō word. */
  readonly segments: readonly FuriganaSegment[]
  /** Shown under the form: the reading of a homograph, else null. */
  readonly reading: string | null
}

export function questionForm(word: Word): QuestionForm {
  if (word.kanaUsual || word.kanjiForm === null) {
    return { segments: [{ text: word.reading }], reading: null }
  }
  if (word.nonJoyo && word.furigana) return { segments: word.furigana, reading: null }
  return { segments: [{ text: word.kanjiForm }], reading: word.homograph ? word.reading : null }
}
