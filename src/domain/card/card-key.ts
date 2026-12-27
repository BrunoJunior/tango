/**
 * The way a word is asked: from Japanese to French, from French to Japanese (D16), or its reading
 * from its kanji form (D117).
 */
export type WordFacet = 'jp_fr' | 'fr_jp' | 'reading'

/** Key of the card that tests the meaning of a kanji. */
export function kanjiMeaningCardKey(character: string): string {
  return `kanji:${character}:meaning`
}

/** Key of the card that tests a word from Japanese to French; the rank is frozen (D30). */
export function wordJpFrCardKey(rank: number): string {
  return `word:${rank}:jp_fr`
}

/** Key of the card that tests a word from French to Japanese (D16). */
export function wordFrJpCardKey(rank: number): string {
  return `word:${rank}:fr_jp`
}

/** Key of the card that tests the reading of a word written in kanji (D117). */
export function wordReadingCardKey(rank: number): string {
  return `word:${rank}:reading`
}

/** Key of the card of each facet of a word. */
export const WORD_CARD_KEY: Readonly<Record<WordFacet, (rank: number) => string>> = {
  jp_fr: wordJpFrCardKey,
  fr_jp: wordFrJpCardKey,
  reading: wordReadingCardKey,
}

const CARD_KEY = /^(?:kanji:\p{Script=Han}:meaning|word:[1-9]\d*:(?:jp_fr|fr_jp|reading))$/u

/** Whether the key has the shape of a kanji meaning card or of a word card. */
export function isCardKey(key: string): boolean {
  return CARD_KEY.test(key)
}
