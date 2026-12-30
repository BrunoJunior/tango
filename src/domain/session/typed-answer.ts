/** Punctuation, quotes and spaces at either end of a meaning: « voir », n’est-ce pas ? */
const SURROUNDING_PUNCTUATION = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu
/** Combining marks of Latin accents only: the kana voicing marks (U+3099, U+309A) are kept. */
const LATIN_ACCENTS = /[̀-ͯ]/gu
const KATAKANA = /[ァ-ヶ]/gu
const LATIN = /\p{Script=Latin}/u
// The long vowel mark ー is in neither kana script (Unicode puts it in Common).
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u
const KANJI = /\p{Script=Han}/u
/** Distance from a katakana to the hiragana of the same sound. */
const KATAKANA_OFFSET = 0x60

/**
 * The meanings of a list of meanings or of a translation (D67): parentheses and their content
 * removed ("bien (adverbe) ; très" gives "bien" and "très"), split on ";", "," and ":" ("copule :
 * être" gives "copule" and "être"), spaces collapsed.
 */
export function splitMeanings(text: string): string[] {
  return text
    .replace(/\([^)]*\)/gu, ' ')
    .split(/[;,:]/u)
    .map((meaning) => meaning.replace(/\s+/gu, ' ').trim())
    .filter((meaning) => meaning !== '')
}

/**
 * Whether a typed answer is right: each of its meanings, split like the accepted ones, is one of
 * them, compared without case, Latin accents or surrounding punctuation (D100). Blank: false.
 */
export function matchesMeanings(typed: string, accepted: readonly string[]): boolean {
  const acceptedKeys = new Set(accepted.flatMap(meaningKeys))
  const typedKeys = meaningKeys(typed)
  return typedKeys.length > 0 && typedKeys.every((key) => acceptedKeys.has(key))
}

/**
 * Whether a typed Japanese answer is one of the forms of a word (its kanji form or its reading),
 * hiragana and katakana alike, half and full width alike (D100). Blank: false.
 */
export function matchesJapanese(typed: string, forms: readonly string[]): boolean {
  const key = japaneseKey(typed)
  return key !== '' && forms.some((form) => japaneseKey(form) === key)
}

/** What a question expects to be typed: a reading in kana, a Japanese word, a French meaning. */
export type ExpectedScript = 'reading' | 'japanese' | 'french'

/**
 * Whether a typed answer is in the wrong script for the question (D143). Only its letters count,
 * after NFKC (full-width letters are Latin): a reading refuses Latin letters only or a letter
 * neither kana nor Latin (a kanji); a Japanese word refuses Latin letters only; French refuses a
 * kana or a kanji. Kana mixed with Latin (Tシャツ) passes. Without letters: false.
 */
export function isWrongScript(typed: string, expected: ExpectedScript): boolean {
  const letters = typed.normalize('NFKC').match(/\p{L}/gu) ?? []
  const latinOnly = letters.length > 0 && letters.every((letter) => LATIN.test(letter))
  if (expected === 'japanese') return latinOnly
  if (expected === 'french')
    return letters.some((letter) => KANA.test(letter) || KANJI.test(letter))
  return latinOnly || letters.some((letter) => !KANA.test(letter) && !LATIN.test(letter))
}

// NFKC first: full-width letters and "…" become what a keyboard types, before the split.
export function meaningKeys(text: string): string[] {
  return splitMeanings(text.normalize('NFKC'))
    .map(meaningKey)
    .filter((key) => key !== '')
}

/** A meaning compared without case, Latin accents or surrounding punctuation (D100). */
export function meaningKey(meaning: string): string {
  return meaning
    .toLowerCase()
    .replace(/œ/gu, 'oe')
    .replace(/æ/gu, 'ae')
    .replace(/’/gu, "'")
    .normalize('NFD')
    .replace(LATIN_ACCENTS, '')
    .normalize('NFC')
    .replace(SURROUNDING_PUNCTUATION, '')
}

/** Japanese compared hiragana and katakana alike, half and full width alike, spaces ignored. */
export function japaneseKey(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\s+/gu, '')
    .replace(KATAKANA, (kana) => String.fromCharCode(kana.charCodeAt(0) - KATAKANA_OFFSET))
    .replace(SURROUNDING_PUNCTUATION, '')
}
