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

/**
 * A word written as the fr_jp choices show it (D101): the form its jp_fr question shows, as plain
 * text. The reading follows in brackets where that question shows it (a homograph, a word in
 * non-jōyō kanji), so that two choices are never written the same.
 */
export function writtenForm(
  word: Pick<Word, 'kanjiForm' | 'reading' | 'kanaUsual' | 'homograph' | 'nonJoyo'>,
): string {
  if (word.kanaUsual || word.kanjiForm === null) return word.reading
  return word.homograph || word.nonJoyo ? `${word.kanjiForm}（${word.reading}）` : word.kanjiForm
}

/** What the fr_jp question shows of a word (D101). */
export interface FrenchQuestion {
  /** The whole translation, without its precisions written in Japanese. */
  readonly translation: string
  readonly category: string
  /** The other words with the same translation and category, written: the word is none of them. */
  readonly otherWords: readonly string[]
}

/** A precision in brackets holding kana or kanji: (voir ごらん), (かもしれない). */
const JAPANESE_PRECISION =
  /\s*\([^)]*[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}][^)]*\)/gu

export function frenchQuestion(word: Word, words: readonly Word[]): FrenchQuestion {
  const translation = frenchTranslation(word)
  const otherWords = words
    .filter(
      (other) =>
        other.rank !== word.rank &&
        other.category === word.category &&
        frenchTranslation(other) === translation,
    )
    .map(writtenForm)
  return { translation, category: word.category, otherWords }
}

function frenchTranslation(word: Pick<Word, 'translation'>): string {
  return word.translation.replace(JAPANESE_PRECISION, '').trim()
}

/** What the reading question shows of a word (D117). */
export interface ReadingQuestion {
  /** Without furigana: the reading is the answer. */
  readonly kanjiForm: string
  readonly category: string
  /** The translation of a homograph, without its precisions in Japanese, else null. */
  readonly translation: string | null
}

export function readingQuestion(
  word: Pick<Word, 'kanjiForm' | 'category' | 'translation' | 'homograph'>,
): ReadingQuestion {
  if (word.kanjiForm === null) throw new Error('A word without kanji form has no reading question')
  return {
    kanjiForm: word.kanjiForm,
    category: word.category,
    // 人 is ひと or にん: the translation tells which reading is expected.
    translation: word.homograph ? frenchTranslation(word) : null,
  }
}
