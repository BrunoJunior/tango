import type { KanjiEntry } from '../reference/kanji.ts'
import type { Word } from '../reference/word.ts'
import { shuffle } from './session.ts'

const WRONG_CHOICE_COUNT = 3
/** The wrong choices are drawn among this many closest candidates, so that they vary (D66). */
const CLOSEST_COUNT = 10

/** The 4 choices offered after "Pas sûr", in display order, and the right one among them. */
export interface MultipleChoice {
  readonly choices: readonly string[]
  readonly answer: string
}

type ChoiceKanji = Pick<KanjiEntry, 'meanings' | 'meaningLanguage' | 'jlpt' | 'parts'>
type ChoiceWord = Pick<Word, 'translation' | 'category'>

/**
 * The meanings of the kanji and of 3 other kanji in the same language, drawn among the 10 closest:
 * those sharing the most parts first, then those of the same JLPT level, then any (D66).
 */
export function kanjiChoices<K extends ChoiceKanji>(
  kanji: K,
  allKanji: readonly K[],
  random: () => number,
): MultipleChoice {
  const sharedParts = (other: K) => other.parts.filter((part) => kanji.parts.includes(part)).length
  const sameLanguage = allKanji.filter((other) => other.meaningLanguage === kanji.meaningLanguage)
  const ranked = shuffle(sameLanguage, random)
    .map((other) => ({
      other,
      parts: sharedParts(other),
      level: other.jlpt === kanji.jlpt ? 1 : 0,
    }))
    .sort((a, b) => b.parts - a.parts || b.level - a.level)
    .map(({ other }) => other)
  return multipleChoice(kanji, ranked, meaningText, random)
}

/**
 * The translation of the word and of 3 other words, drawn among the 10 closest: same category
 * first (D66).
 */
export function wordChoices<W extends ChoiceWord>(
  word: W,
  allWords: readonly W[],
  random: () => number,
): MultipleChoice {
  const shuffled = shuffle(allWords, random)
  const sameCategory = (other: W) => other.category === word.category
  const ranked = [
    ...shuffled.filter(sameCategory),
    ...shuffled.filter((other) => !sameCategory(other)),
  ]
  return multipleChoice(word, ranked, (other) => other.translation, random)
}

function meaningText(kanji: ChoiceKanji): string {
  return kanji.meanings.join(', ')
}

/**
 * Draws 3 of the 10 closest candidates sharing no meaning with the answer, none sharing a meaning
 * with another; further candidates, in order, only make up for those left out. The text of a
 * candidate is only built when it is reached: the pool holds the whole reference.
 */
function multipleChoice<T>(
  item: T,
  candidates: readonly T[],
  text: (candidate: T) => string,
  random: () => number,
): MultipleChoice {
  const answer = text(item)
  const taken = new Set(meaningsOf(answer))
  const closest: string[] = []
  let next = 0
  for (; next < candidates.length && closest.length < CLOSEST_COUNT; next++) {
    const candidate = text(candidates[next] as T)
    if (!meaningsOf(candidate).some((meaning) => taken.has(meaning))) closest.push(candidate)
  }
  const wrong: string[] = []
  function* inOrder(): Generator<string> {
    yield* shuffle(closest, random)
    for (; next < candidates.length; next++) yield text(candidates[next] as T)
  }
  for (const candidate of inOrder()) {
    if (wrong.length === WRONG_CHOICE_COUNT) break
    const meanings = meaningsOf(candidate)
    if (meanings.some((meaning) => taken.has(meaning))) continue
    meanings.forEach((meaning) => taken.add(meaning))
    wrong.push(candidate)
  }
  if (wrong.length < WRONG_CHOICE_COUNT) {
    throw new Error(`Only ${wrong.length} wrong choices for "${answer}"`)
  }
  return { choices: shuffle([answer, ...wrong], random), answer }
}

// "bien (adverbe) ; très" gives "bien" and "très": a parenthesis only qualifies a meaning.
// "copule : être" gives "copule" and "être": a colon introduces the meanings of a label.
function meaningsOf(text: string): string[] {
  return text
    .replace(/\([^)]*\)/gu, ' ')
    .split(/[;,:]/u)
    .map((meaning) => meaning.toLowerCase().replace(/\s+/gu, ' ').trim())
    .filter((meaning) => meaning !== '')
}
