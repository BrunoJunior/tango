/** Key of the card that tests the meaning of a kanji. */
export function kanjiMeaningCardKey(character: string): string {
  return `kanji:${character}:meaning`
}

/** Key of the card that tests a word from Japanese to French; the rank is frozen (D30). */
export function wordJpFrCardKey(rank: number): string {
  return `word:${rank}:jp_fr`
}
