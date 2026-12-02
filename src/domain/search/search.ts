import type { Kanji } from '../reference/kanji.ts'
import type { Word } from '../reference/word.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card/card-key.ts'
import type { SessionItem } from '../session/session.ts'
import { japaneseKey, meaningKey, meaningKeys } from '../session/typed-answer.ts'

/** Most sheets a search shows; the screen tells how many matched in all (D120). */
export const SEARCH_RESULT_CAP = 50

type SearchableKanji = Pick<
  Kanji,
  'character' | 'meanings' | 'onReadings' | 'kunReadings' | 'introductionRank'
>
type SearchableWord = Pick<Word, 'rank' | 'kanjiForm' | 'reading' | 'translation'>

export interface SearchResults<K, W> {
  /** At most SEARCH_RESULT_CAP, best first. */
  readonly items: readonly SessionItem<K, W>[]
  /** Every match, beyond the cap too. */
  readonly total: number
}

/** How a text matches the query, best first. */
const TYPED_KANJI = 0
const EXACT = 1
const PREFIX = 2
const INNER = 3

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u
/** Okurigana dot and prefix or suffix dash of a KANJIDIC reading, wave dashes of a typed one. */
const READING_MARKS = /[.\-~〜～]/gu

interface Match<K, W> {
  readonly item: SessionItem<K, W>
  readonly level: number
  /** CSV rank (frequency) of a word, learning order of a kanji. */
  readonly order: number
}

/**
 * Kanji and words matching the query (D120). Japanese (any kana or kanji): word forms and readings,
 * kanji characters and on and kun readings, hiragana and katakana alike, okurigana dots and 〜
 * ignored. Otherwise French: kanji meanings and word translations, without case or Latin accents;
 * the details in brackets only as containing the query. Order: the kanji typed alone, then exact,
 * starts with, contains; within each, words by CSV rank, then kanji by learning order. A word comes
 * with its jp_fr card.
 */
export function search<K extends SearchableKanji, W extends SearchableWord>(
  query: string,
  kanji: readonly K[],
  words: readonly W[],
): SearchResults<K, W> {
  const normalized = query.normalize('NFKC')
  const japanese = JAPANESE.test(normalized)
  const key = japanese ? readingKey(normalized) : meaningKey(normalized)
  if (key === '') return { items: [], total: 0 }
  const matches: Match<K, W>[] = []
  for (const word of words) {
    const level = japanese
      ? matchLevel(key, [word.kanjiForm ?? '', word.reading].map(readingKey))
      : frenchLevel(key, [word.translation])
    const cardKey = wordJpFrCardKey(word.rank)
    if (level !== null) {
      matches.push({
        item: { kind: 'word', facet: 'jp_fr', cardKey, word },
        level,
        order: word.rank,
      })
    }
  }
  for (const entry of kanji) {
    const level =
      japanese && entry.character === key
        ? TYPED_KANJI
        : japanese
          ? matchLevel(key, [...entry.onReadings, ...entry.kunReadings].map(readingKey))
          : frenchLevel(key, entry.meanings)
    const cardKey = kanjiMeaningCardKey(entry.character)
    if (level !== null) {
      matches.push({
        item: { kind: 'kanji', cardKey, kanji: entry },
        level,
        order: entry.introductionRank,
      })
    }
  }
  matches.sort(
    (a, b) =>
      a.level - b.level ||
      Number(a.item.kind === 'kanji') - Number(b.item.kind === 'kanji') ||
      a.order - b.order,
  )
  return {
    items: matches.slice(0, SEARCH_RESULT_CAP).map((match) => match.item),
    total: matches.length,
  }
}

function readingKey(text: string): string {
  return japaneseKey(text.replace(READING_MARKS, ''))
}

/**
 * How French meanings match the key: split, without their details in brackets; else, details
 * included, only as containing it, so that a match outside the brackets stays ahead (D120).
 */
function frenchLevel(key: string, texts: readonly string[]): number | null {
  const level = matchLevel(key, texts.flatMap(meaningKeys))
  if (level !== null) return level
  return texts.some((text) => meaningKey(text.normalize('NFKC')).includes(key)) ? INNER : null
}

/** The best way one of the texts matches the key; null when none does. */
function matchLevel(key: string, texts: readonly string[]): number | null {
  if (texts.includes(key)) return EXACT
  if (texts.some((text) => text.startsWith(key))) return PREFIX
  return texts.some((text) => text.includes(key)) ? INNER : null
}
