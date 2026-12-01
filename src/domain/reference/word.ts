import { splitFurigana, type FuriganaSegment } from './furigana.ts'

export const KANA_USUAL_REMARK = 'Écrit surtout en kana'
/** The CSV category of the particles: the only one, no variant (D71). */
export const PARTICLE_CATEGORY = 'particule'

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

/** Our reference note on a particle: its role and examples of use (regles.md §14). */
export interface ParticleNote {
  readonly rank: number
  /** The reading of the particle, checked against the word of that rank. */
  readonly particle: string
  readonly role: string
  readonly examples: readonly ExampleSentence[]
}

export interface ExampleSentence {
  readonly japanese: string
  readonly french: string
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
  /** The note of a particle; null for any other word. */
  readonly particleNote: ParticleNote | null
}

export function isParticle(row: WordRow): boolean {
  return row.category === PARTICLE_CATEGORY
}

/**
 * Whether the word has a reading to ask (D117): written in jōyō kanji and not usually in kana,
 * whose jp_fr question shows the reading (D65). Exactly the words with prerequisite kanji: a kana
 * word, a non-jōyō word and a word without kanji form have none, and the build refuses a mix of
 * jōyō and non-jōyō kanji.
 */
export function hasReadingFacet(word: Pick<Word, 'prerequisiteKanji'>): boolean {
  return word.prerequisiteKanji.length > 0
}

export function buildWords(
  rows: readonly WordRow[],
  joyo: ReadonlySet<string>,
  particleNotes: readonly ParticleNote[],
): readonly Word[] {
  const homographs = findHomographForms(rows)
  const notes = indexParticleNotes(rows, particleNotes)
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
        particleNote: notes.get(row.rank) ?? null,
      }
    } catch (error) {
      throw new Error(
        `word ${row.rank}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      )
    }
  })
}

/** Every particle gets exactly one note, and every note goes to a particle. */
function indexParticleNotes(
  rows: readonly WordRow[],
  particleNotes: readonly ParticleNote[],
): ReadonlyMap<number, ParticleNote> {
  const rowsByRank = new Map(rows.map((row) => [row.rank, row]))
  const notes = new Map<number, ParticleNote>()
  for (const note of particleNotes) {
    const row = rowsByRank.get(note.rank)
    const fail = (message: string) => new Error(`particle note ${note.rank}: ${message}`)
    if (!row) throw fail('no such word')
    if (!isParticle(row)) throw fail(`word ${row.rank} is not a particle`)
    if (note.particle !== row.reading) {
      throw fail(`expected the particle ${row.reading}, got ${note.particle}`)
    }
    if (notes.has(note.rank)) throw fail('duplicate')
    notes.set(note.rank, note)
  }
  const missing = rows.filter((row) => isParticle(row) && !notes.has(row.rank))
  if (missing.length > 0) {
    throw new Error(`no particle note for word ${missing.map((row) => row.rank).join(', ')}`)
  }
  return notes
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
