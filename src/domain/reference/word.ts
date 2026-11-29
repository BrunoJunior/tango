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
}

export function buildWords(rows: readonly WordRow[], joyo: ReadonlySet<string>): readonly Word[] {
  const homographs = findHomographForms(rows)
  return rows.map((row) => {
    const kanaUsual = row.remark === KANA_USUAL_REMARK
    return {
      ...row,
      kanaUsual,
      homograph: row.kanjiForm !== null && homographs.has(row.kanjiForm),
      prerequisiteKanji: kanaUsual ? [] : extractJoyoKanji(row.kanjiForm ?? '', joyo),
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
