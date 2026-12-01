// Turns the progress tracked on Claude.ai (`suivi_japonais.json`, regles.md §8) into cards and
// notes. The file crosses a boundary: any deviation throws a French message naming the entry.
import type { Word } from '../reference/word.ts'
import { reviewCard, type Card } from '../card/card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card/card-key.ts'
import { HISTORY_NOTE_PREFIX, type CardNote } from '../card/card-note.ts'
import {
  hasFreeText,
  legacyQuizDate,
  parseLegacyHistory,
  type LegacyQuizResult,
} from './legacy-history.ts'
import { isRecord, withEntryName } from './validation.ts'

/** The reference data an import is checked against. */
export interface LegacyReference {
  readonly kanji: readonly string[]
  readonly words: readonly Pick<Word, 'rank' | 'kanjiForm' | 'reading'>[]
}

export interface LegacyProgress {
  readonly kanjiCards: readonly Card[]
  readonly wordCards: readonly Card[]
  readonly notes: readonly CardNote[]
}

const SUPPORTED_VERSION = 5
// The global fr_jp note is replaced by rule D16.
const IGNORED_NOTE_KEY = 'fr_jp'

interface LegacyItem {
  readonly cardKey: string
  readonly history: string
  readonly results: readonly [LegacyQuizResult, ...LegacyQuizResult[]]
}

/**
 * Replays each history in FSRS (one review per item and per quiz), with the target retention set
 * at import time (D89), and gathers the notes. Other root fields (status, next quiz, legend…) are
 * informative and ignored: FSRS recomputes them.
 */
export function parseLegacyProgress(
  data: unknown,
  reference: LegacyReference,
  targetRetention: number,
): LegacyProgress {
  if (!isRecord(data)) throw new Error('le fichier doit contenir un objet JSON')
  if (data.version !== SUPPORTED_VERSION) {
    throw new Error(`version ${SUPPORTED_VERSION} attendue, trouvée « ${String(data.version)} »`)
  }
  const kanji = parseKanjiItems(table(data, 'kanji'), reference)
  const words = parseWordItems(table(data, 'vocab'), reference)
  if (kanji.size === 0 && words.size === 0) throw new Error('aucun élément à importer')
  return {
    kanjiCards: [...kanji.values()].map((item) => replay(item, targetRetention)),
    wordCards: [...words.values()].map((item) => replay(item, targetRetention)),
    notes: [
      ...fileNotes(table(data, 'notes'), kanji, words),
      ...[...kanji.values(), ...words.values()].flatMap(historyNote),
    ],
  }
}

function table(data: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = data[key]
  if (!isRecord(value)) throw new Error(`« ${key} » : objet attendu`)
  return value
}

/** Kanji items keyed by their character, as the notes refer to them. */
function parseKanjiItems(
  entries: Record<string, unknown>,
  reference: LegacyReference,
): Map<string, LegacyItem> {
  const known = new Set(reference.kanji)
  return new Map(
    Object.entries(entries).map(([character, entry]) =>
      withEntryName(`kanji « ${character} »`, () => {
        if (!known.has(character)) throw new Error('absent du référentiel')
        return [character, checkedItem(kanjiMeaningCardKey(character), entry)]
      }),
    ),
  )
}

/** Word items keyed by their rank, as the notes refer to them. */
function parseWordItems(
  entries: Record<string, unknown>,
  reference: LegacyReference,
): Map<string, LegacyItem> {
  const wordsByRank = new Map(reference.words.map((word) => [word.rank, word]))
  return new Map(
    Object.entries(entries).map(([key, entry]) => {
      if (!/^[1-9]\d*$/.test(key)) throw new Error(`mot « ${key} » : rang attendu`)
      return withEntryName(`mot n° ${key}`, () => {
        const word = wordsByRank.get(Number(key))
        if (!word) throw new Error('absent du référentiel')
        if (!isRecord(entry)) throw new Error('objet attendu')
        const unexpected = Object.keys(entry).find((field) => field !== 'm' && field !== 'jp_fr')
        // fr_jp included: it is absent until tested, and words were never tested that way; nor
        // were readings (D117).
        if (unexpected !== undefined) throw new Error(`clé inattendue « ${unexpected} »`)
        // The displayed word guards against a shifted rank: the card would test another word.
        if (
          typeof entry.m !== 'string' ||
          (entry.m !== word.kanjiForm && entry.m !== word.reading)
        ) {
          const expected = word.kanjiForm ?? word.reading
          throw new Error(
            `« ${String(entry.m)} » ne correspond pas au mot de ce rang (« ${expected} »)`,
          )
        }
        return [key, checkedItem(wordJpFrCardKey(word.rank), entry.jp_fr)]
      })
    }),
  )
}

/** Checks the `[status, last quiz, next review, history]` entry and its history. */
function checkedItem(cardKey: string, entry: unknown): LegacyItem {
  const history: unknown = Array.isArray(entry) && entry.length === 4 ? entry[3] : undefined
  if (typeof history !== 'string') {
    throw new Error('tableau [statut, dernier quiz, prochaine révision, historique] attendu')
  }
  return { cardKey, history, results: parseLegacyHistory(history) }
}

// Built through reviewCard, so an imported card has the very shape of a card made in the app (D48).
function replay({ cardKey, results }: LegacyItem, targetRetention: number): Card {
  const review = (card: Card | undefined, { quiz, rating }: LegacyQuizResult): Card =>
    reviewCard(card, { cardKey, answeredAt: legacyQuizDate(quiz), rating }, targetRetention)
  const [first, ...rest] = results
  return rest.reduce(review, review(undefined, first))
}

function fileNotes(
  notes: Record<string, unknown>,
  kanji: ReadonlyMap<string, LegacyItem>,
  words: ReadonlyMap<string, LegacyItem>,
): CardNote[] {
  return Object.entries(notes)
    .filter(([key]) => key !== IGNORED_NOTE_KEY)
    .map(([key, text]) =>
      withEntryName(`note « ${key} »`, () => {
        const [kind, id = ''] = key.split(/:(.*)/u)
        const item = kind === 'kanji' ? kanji.get(id) : kind === 'vocab' ? words.get(id) : undefined
        if (!item) throw new Error('aucun élément correspondant dans le fichier')
        if (typeof text !== 'string' || text.trim() === '') throw new Error('texte attendu')
        return { cardKey: item.cardKey, text }
      }),
    )
}

// The free text ("sens", "lecture (にち)") only makes sense next to its tokens: the whole history
// is kept verbatim (D54).
function historyNote({ cardKey, history }: LegacyItem): CardNote[] {
  return hasFreeText(history) ? [{ cardKey, text: `${HISTORY_NOTE_PREFIX}${history}` }] : []
}
