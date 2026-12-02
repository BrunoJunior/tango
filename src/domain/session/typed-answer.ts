/** Punctuation, quotes and spaces at either end of a meaning: « voir », n’est-ce pas ? */
const SURROUNDING_PUNCTUATION = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu
/** Combining marks of Latin accents only: the kana voicing marks (U+3099, U+309A) are kept. */
const LATIN_ACCENTS = /[̀-ͯ]/gu
const KATAKANA = /[ァ-ヶ]/gu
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
