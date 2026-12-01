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

const CARD_KEY = /^(?:kanji:\p{Script=Han}:meaning|word:[1-9]\d*:(?:jp_fr|fr_jp))$/u

/** Whether the key has the shape of a kanji meaning card or of a word card. */
export function isCardKey(key: string): boolean {
  return CARD_KEY.test(key)
}
