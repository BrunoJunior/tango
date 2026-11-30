import { splitFurigana, type FuriganaSegment } from './furigana.ts'

export const KANA_USUAL_REMARK = 'Écrit surtout en kana'

/** A row of the word CSV, identified by its frozen rank (D30). */
export interface WordRow {
  readonly rank: number
  readonly kanjiForm: string | null
  readonly reading: string
  readonly category: string
  readonly translation: string
  readonly example: string
  readonly exampleTranslation: string
  readonly remark: string | null
}

export interface Word extends WordRow {
  readonly kanaUsual: boolean
  readonly homograph: boolean
  /** Jōyō kanji to know before the word unlocks, in order of appearance. */
  readonly prerequisiteKanji: readonly string[]
  /** The kanji form split for ruby display; null without kanji form. */
  readonly furigana: readonly FuriganaSegment[] | null
  /** Written in kanji that are all outside the jōyō list: the question shows its furigana. */
  readonly nonJoyo: boolean
}

export function buildWords(rows: readonly WordRow[], joyo: ReadonlySet<string>): readonly Word[] {
  const homographs = findHomographForms(rows)
  return rows.map((row) => {
    try {
      const kanaUsual = row.remark === KANA_USUAL_REMARK
      return {
        ...row,
        kanaUsual,
        homograph: row.kanjiForm !== null && homographs.has(row.kanjiForm),
        prerequisiteKanji: kanaUsual ? [] : extractJoyoKanji(row.kanjiForm ?? '', joyo),
        furigana: row.kanjiForm === null ? null : splitFurigana(row.kanjiForm, row.reading),
        nonJoyo: !kanaUsual && isWrittenInNonJoyoKanji(row.kanjiForm ?? '', joyo),
      }
    } catch (error) {
      throw new Error(
        `word ${row.rank}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      )
    }
  })
}

function findHomographForms(rows: readonly WordRow[]): ReadonlySet<string> {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const { kanjiForm } of rows) {
    if (kanjiForm === null) continue
    if (seen.has(kanjiForm)) repeated.add(kanjiForm)
    seen.add(kanjiForm)
  }
  return repeated
}

// Kana, 々 and non-jōyō kanji are not in the jōyō set, so filtering on it drops them all.
function extractJoyoKanji(kanjiForm: string, joyo: ReadonlySet<string>): readonly string[] {
  return [...new Set([...kanjiForm].filter((character) => joyo.has(character)))]
}

// A kanji form mixing both kinds would need a display rule of its own (none in the CSV).
function isWrittenInNonJoyoKanji(kanjiForm: string, joyo: ReadonlySet<string>): boolean {
  const kanji = [...kanjiForm].filter((character) => character !== '々' && isKanji(character))
  const nonJoyo = kanji.filter((character) => !joyo.has(character))
  if (nonJoyo.length > 0 && nonJoyo.length < kanji.length) {
    throw new Error('mixes jōyō and non-jōyō kanji')
  }
  return kanji.length > 0 && nonJoyo.length === kanji.length
}

function isKanji(character: string): boolean {
  return /\p{Script=Han}/u.test(character)
}
