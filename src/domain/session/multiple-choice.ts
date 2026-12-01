import type { KanjiEntry } from '../reference/kanji.ts'
import type { Word } from '../reference/word.ts'
import { writtenForm } from '../reference/question-form.ts'
import { shuffle } from './session.ts'
import { splitMeanings } from './typed-answer.ts'

const WRONG_CHOICE_COUNT = 3
/** The wrong choices are drawn among this many closest candidates, so that they vary (D66). */
const CLOSEST_COUNT = 10

/** The 4 choices offered after "Pas sûr", in display order, and the right one among them. */
export interface MultipleChoice {
  readonly choices: readonly string[]
  readonly answer: string
}

type ChoiceKanji = Pick<KanjiEntry, 'meanings' | 'jlpt' | 'parts'>
type ChoiceWord = Pick<Word, 'translation' | 'category'>
type JapaneseChoiceWord = ChoiceWord &
  Pick<Word, 'kanjiForm' | 'reading' | 'kanaUsual' | 'homograph' | 'nonJoyo'>

/**
 * The meanings of the kanji and of 3 other kanji, drawn among the 10 closest: those sharing
 * the most parts first, then those of the same JLPT level, then any (D66).
 */
export function kanjiChoices<K extends ChoiceKanji>(
  kanji: K,
  allKanji: readonly K[],
  random: () => number,
): MultipleChoice {
  const sharedParts = (other: K) => other.parts.filter((part) => kanji.parts.includes(part)).length
  const ranked = shuffle(allKanji, random)
    .map((other) => ({
      other,
      parts: sharedParts(other),
      level: other.jlpt === kanji.jlpt ? 1 : 0,
    }))
    .sort((a, b) => b.parts - a.parts || b.level - a.level)
    .map(({ other }) => other)
  return multipleChoice(kanji, ranked, meaningText, meaningText, random)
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
  const translation = (other: W) => other.translation
  return multipleChoice(word, byCategory(word, allWords, random), translation, translation, random)
}

/**
 * The fr_jp choices (D101): the written word and 3 other words, drawn among the 10 closest, same
 * category first, as `wordChoices`; none sharing a meaning with the word, which would be right too.
 */
export function japaneseChoices<W extends JapaneseChoiceWord>(
  word: W,
  allWords: readonly W[],
  random: () => number,
): MultipleChoice {
  const translation = (other: W) => other.translation
  return multipleChoice(word, byCategory(word, allWords, random), writtenForm, translation, random)
}

function byCategory<W extends ChoiceWord>(word: W, allWords: readonly W[], random: () => number) {
  const shuffled = shuffle(allWords, random)
  const sameCategory = (other: W) => other.category === word.category
  return [...shuffled.filter(sameCategory), ...shuffled.filter((other) => !sameCategory(other))]
}

function meaningText(kanji: ChoiceKanji): string {
  return kanji.meanings.join(', ')
}

/**
 * Draws 3 of the 10 closest candidates sharing no meaning with the answer, none sharing a meaning
 * with another nor written the same; further candidates, in order, only make up for those left
 * out. A choice shows `text`, its meanings come from `meaningText` (the same text, except for
 * fr_jp). The texts of a candidate are only built when it is reached: the pool holds the whole
 * reference.
 */
function multipleChoice<T>(
  item: T,
  candidates: readonly T[],
  text: (candidate: T) => string,
  meaningText: (candidate: T) => string,
  random: () => number,
): MultipleChoice {
  const answer = text(item)
  const taken = new Set(meaningsOf(meaningText(item)))
  const shown = new Set([answer])
  const sharesMeaning = (candidate: T) =>
    meaningsOf(meaningText(candidate)).some((meaning) => taken.has(meaning))
  const closest: T[] = []
  let next = 0
  for (; next < candidates.length && closest.length < CLOSEST_COUNT; next++) {
    const candidate = candidates[next] as T
    if (!sharesMeaning(candidate)) closest.push(candidate)
  }
  const wrong: string[] = []
  function* inOrder(): Generator<T> {
    yield* shuffle(closest, random)
    for (; next < candidates.length; next++) yield candidates[next] as T
  }
  for (const candidate of inOrder()) {
    if (wrong.length === WRONG_CHOICE_COUNT) break
    const candidateText = text(candidate)
    if (shown.has(candidateText) || sharesMeaning(candidate)) continue
    meaningsOf(meaningText(candidate)).forEach((meaning) => taken.add(meaning))
    shown.add(candidateText)
    wrong.push(candidateText)
  }
  if (wrong.length < WRONG_CHOICE_COUNT) {
    throw new Error(`Only ${wrong.length} wrong choices for "${answer}"`)
  }
  return { choices: shuffle([answer, ...wrong], random), answer }
}

function meaningsOf(text: string): string[] {
  return splitMeanings(text).map((meaning) => meaning.toLowerCase())
}
