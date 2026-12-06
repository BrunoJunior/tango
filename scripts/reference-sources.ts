// Parses and strictly validates the reference sources: any unexpected shape throws,
// so a damaged source fails the build instead of shipping wrong data.
import {
  JLPT_LEVELS,
  type JlptLevel,
  type KanjiEntry,
  type KanjiPart,
} from '../src/domain/reference/kanji.ts'
import {
  KANA_USUAL_REMARK,
  type ExampleSentence,
  type ParticleNote,
  type WordRow,
} from '../src/domain/reference/word.ts'

const WORD_COUNT = 2000
const CSV_HEADER = [
  'Rang',
  'Mot (kanji)',
  'Lecture (kana)',
  'Catégorie',
  'Traduction (FR)',
  'Exemple (JP)',
  'Traduction de l’exemple (FR)',
  'Remarque',
  'Fréquence (par million)',
]
type CsvRecord = readonly [string, string, string, string, string, string, string, string, string]
const OPTIONAL_COLUMNS = new Set(['Mot (kanji)', 'Remarque'])
const KNOWN_REMARKS = new Set(['', KANA_USUAL_REMARK])

/** A kanji as read from the JSONL: its parts are bare characters until addPartMeanings. */
export type SourceKanji = Omit<KanjiEntry, 'parts'> & { readonly parts: readonly string[] }

export function parseKanjiJsonl(text: string): readonly SourceKanji[] {
  const [meta, ...records] = splitLines(text).map((line, index) => {
    try {
      return asObject(JSON.parse(line), 'record')
    } catch (error) {
      throw new Error(`line ${index + 1}: ${errorMessage(error)}`, { cause: error })
    }
  })
  if (meta?.t !== 'meta' || !Number.isInteger(meta.count)) {
    throw new Error('line 1: expected the meta block {"t":"meta","count":<n>,...}')
  }
  const entries = records.flatMap((record, index) => {
    try {
      return toKanjiEntries(record)
    } catch (error) {
      throw new Error(`line ${index + 2}: ${errorMessage(error)}`, { cause: error })
    }
  })
  if (entries.length !== meta.count) {
    throw new Error(`expected ${String(meta.count)} kanji (meta count), got ${entries.length}`)
  }
  const characters = new Set(entries.map((entry) => entry.character))
  if (characters.size !== entries.length) throw new Error('duplicate kanji character')
  return entries
}

/** Reads our French translations of the kanji that KANJIDIC2 only gives in English. */
export function parseFrenchMeanings(text: string): ReadonlyMap<string, readonly string[]> {
  const record = asObject(JSON.parse(text), 'the translations')
  return new Map(
    Object.entries(record).map(([key, value]) => {
      const character = singleCharacter(key, 'key')
      const meanings = optionalStrings(value, character)
      if (meanings.length === 0) throw new Error(`${character} has no meaning`)
      if (meanings.some((meaning) => meaning === '' || meaning !== meaning.trim())) {
        throw new Error(`${character}: empty meaning or surrounding spaces`)
      }
      return [character, meanings]
    }),
  )
}

/**
 * Gives our French translations to the kanji without French meanings. Every kanji must end up
 * with French meanings, and every translation must go to a known kanji that has none.
 */
export function addFrenchMeanings(
  entries: readonly SourceKanji[],
  frenchMeanings: ReadonlyMap<string, readonly string[]>,
): readonly SourceKanji[] {
  const characters = new Set(entries.map((entry) => entry.character))
  const unknown = [...frenchMeanings.keys()].filter((character) => !characters.has(character))
  if (unknown.length > 0) throw new Error(`unknown kanji ${unknown.join(' ')}`)
  const missing: string[] = []
  const merged = entries.map((entry): SourceKanji => {
    const meanings = frenchMeanings.get(entry.character)
    if (entry.meanings.length > 0) {
      if (meanings) throw new Error(`${entry.character} already has French meanings`)
      return entry
    }
    if (!meanings) {
      missing.push(entry.character)
      return entry
    }
    return { ...entry, meanings }
  })
  if (missing.length > 0) {
    throw new Error(`no French meaning for ${missing.length} kanji: ${missing.join(' ')}`)
  }
  return merged
}

/** Reads our French names of the kanji parts; a part is shown as its `glyph` when it has one. */
export function parseRadicals(text: string): ReadonlyMap<string, KanjiPart> {
  const record = asObject(JSON.parse(text), 'the radicals')
  return new Map(
    Object.entries(record).map(([key, value]) => {
      const part = singleCharacter(key, 'key')
      try {
        const radical = strictObject(value, ['meaning', 'glyph'])
        return [
          part,
          {
            glyph: radical.glyph === undefined ? part : singleCharacter(radical.glyph, 'glyph'),
            meaning: trimmedText(radical.meaning, 'meaning'),
          },
        ]
      } catch (error) {
        throw new Error(`${part}: ${errorMessage(error)}`, { cause: error })
      }
    }),
  )
}

/**
 * Gives each part of the kanji its glyph and French meaning. Every part must have a radical
 * entry, and every entry must be used by a kanji.
 */
export function addPartMeanings(
  entries: readonly SourceKanji[],
  radicals: ReadonlyMap<string, KanjiPart>,
): readonly KanjiEntry[] {
  const parts = new Set(entries.flatMap((entry) => entry.parts))
  const missing = [...parts].filter((part) => !radicals.has(part))
  if (missing.length > 0) throw new Error(`no meaning for the part ${missing.join(' ')}`)
  const unused = [...radicals.keys()].filter((part) => !parts.has(part))
  if (unused.length > 0) throw new Error(`unused radicals ${unused.join(' ')}`)
  return entries.map((entry) => ({
    ...entry,
    parts: entry.parts.map((part) => radicals.get(part) as KanjiPart),
  }))
}

/** Reads our particle notes; buildWords checks that they match the particles of the CSV. */
export function parseParticleNotes(text: string): readonly ParticleNote[] {
  const notes: unknown = JSON.parse(text)
  if (!Array.isArray(notes)) throw new Error('the notes must be an array')
  return notes.map((value: unknown, index) => {
    try {
      const note = strictObject(value, ['rank', 'particle', 'role', 'examples'])
      if (!Array.isArray(note.examples) || note.examples.length < 2 || note.examples.length > 3) {
        throw new Error('expected 2 or 3 examples')
      }
      return {
        rank: positiveInteger(note.rank, 'rank'),
        particle: trimmedText(note.particle, 'particle'),
        role: trimmedText(note.role, 'role'),
        examples: note.examples.map(toExampleSentence),
      }
    } catch (error) {
      throw new Error(`note ${index + 1}: ${errorMessage(error)}`, { cause: error })
    }
  })
}

function toExampleSentence(value: unknown, index: number): ExampleSentence {
  try {
    const example = strictObject(value, ['japanese', 'french'])
    return {
      japanese: trimmedText(example.japanese, 'japanese'),
      french: trimmedText(example.french, 'french'),
    }
  } catch (error) {
    throw new Error(`example ${index + 1}: ${errorMessage(error)}`, { cause: error })
  }
}

export function parseWordsCsv(text: string): readonly WordRow[] {
  const [header, ...lines] = splitLines(text)
  if (header !== CSV_HEADER.join(',')) {
    throw new Error(`line 1: expected the header ${CSV_HEADER.join(',')}`)
  }
  const rows = lines.map((line, index) => {
    try {
      return toWordRow(splitCsvLine(line))
    } catch (error) {
      throw new Error(`line ${index + 2}: ${errorMessage(error)}`, { cause: error })
    }
  })
  if (rows.length !== WORD_COUNT)
    throw new Error(`expected ${WORD_COUNT} words, got ${rows.length}`)
  const sorted = rows.toSorted((a, b) => a.rank - b.rank)
  const gap = sorted.findIndex((row, index) => row.rank !== index + 1)
  if (gap !== -1) {
    throw new Error(`expected ranks 1 to ${WORD_COUNT}: rank ${gap + 1} is missing or duplicated`)
  }
  return sorted
}

function toKanjiEntries(record: Record<string, unknown>): SourceKanji[] {
  if (record.t === 'f') return [] // Non-jōyō frequency entry: not part of the reference.
  if (record.t !== 'k') throw new Error(`unknown line type ${JSON.stringify(record.t)}`)
  const meanings = asObject(record.mean, 'mean')
  return [
    {
      character: singleCharacter(record.c, 'c'),
      // Empty when KANJIDIC2 only gives English meanings: addFrenchMeanings fills them.
      meanings: optionalStrings(meanings.fr, 'mean.fr'),
      onReadings: optionalStrings(record.on, 'on'),
      kunReadings: optionalStrings(record.kun, 'kun'),
      strokeCount: positiveInteger(record.strokes, 'strokes'),
      jlpt: record.jlpt === undefined ? null : jlptLevel(record.jlpt),
      frequencyRank: record.freq === undefined ? null : positiveInteger(record.freq, 'freq'),
      parts: optionalStrings(record.parts, 'parts'),
    },
  ]
}

function toWordRow(fields: readonly string[]): WordRow {
  if (fields.length !== CSV_HEADER.length) {
    throw new Error(`expected ${CSV_HEADER.length} columns, got ${fields.length}`)
  }
  CSV_HEADER.forEach((column, index) => {
    const value = fields[index] ?? ''
    if (!OPTIONAL_COLUMNS.has(column) && value === '') {
      throw new Error(`column "${column}" is empty`)
    }
    if (value !== value.trim()) throw new Error(`column "${column}" has surrounding spaces`)
  })
  // Safe once the column count is checked.
  const [rank, kanjiForm, reading, category, translation, example, exampleTranslation, remark] =
    fields as CsvRecord
  if (!/^[1-9]\d*$/.test(rank)) throw new Error(`invalid rank "${rank}"`)
  if (!KNOWN_REMARKS.has(remark)) throw new Error(`unknown remark "${remark}"`)
  return {
    rank: Number(rank),
    kanjiForm: kanjiForm === '' ? null : kanjiForm,
    reading,
    category,
    translation,
    example,
    exampleTranslation,
    remark: remark === '' ? null : remark,
  }
}

function splitLines(text: string): string[] {
  const lines = text.split(/\r?\n/)
  if (lines.at(-1) === '') lines.pop()
  return lines
}

// One CSV record per line (the source has no multi-line field). A quote toggles the
// quoted state; a quote right after a closing quote is an escaped "" and is kept.
function splitCsvLine(line: string): string[] {
  const fields: string[] = []
  let field = ''
  let quoted = false
  let previous = ''
  for (const character of line) {
    if (character === '"') {
      if (!quoted && previous === '"') field += '"'
      else if (!quoted && field !== '') throw new Error('quote inside an unquoted field')
      quoted = !quoted
    } else if (character === ',' && !quoted) {
      fields.push(field)
      field = ''
    } else {
      if (!quoted && previous === '"') throw new Error('text after a closing quote')
      field += character
    }
    previous = character
  }
  if (quoted) throw new Error('unterminated quoted field')
  return [...fields, field]
}

function asObject(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${field} must be an object`)
  }
  return value as Record<string, unknown>
}

// An unknown field is most likely a typo of a known one, whose value would be lost.
function strictObject(value: unknown, fields: readonly string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('expected an object')
  }
  const unknown = Object.keys(value).find((field) => !fields.includes(field))
  if (unknown !== undefined) throw new Error(`unknown field "${unknown}"`)
  return value as Record<string, unknown>
}

function trimmedText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value === '' || value !== value.trim()) {
    throw new Error(`${field} must be a non-empty string without surrounding spaces`)
  }
  return value
}

function optionalStrings(value: unknown, field: string): readonly string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`${field} must be an array of strings`)
  }
  return value
}

function singleCharacter(value: unknown, field: string): string {
  if (typeof value !== 'string' || [...value].length !== 1) {
    throw new Error(`${field} must be a single character, got ${JSON.stringify(value)}`)
  }
  return value
}

function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${field} must be a positive integer, got ${JSON.stringify(value)}`)
  }
  return value
}

function jlptLevel(value: unknown): JlptLevel {
  const level = JLPT_LEVELS.find((candidate) => candidate === value)
  if (!level)
    throw new Error(`jlpt must be one of ${JLPT_LEVELS.join(', ')}, got ${JSON.stringify(value)}`)
  return level
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
