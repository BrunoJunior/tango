/** Key of the card that tests the meaning of a kanji. */
export function kanjiMeaningCardKey(character: string): string {
  return `kanji:${character}:meaning`
}
