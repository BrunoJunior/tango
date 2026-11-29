import type { Kanji } from '../domain/reference/kanji.ts'
import type { Word } from '../domain/reference/word.ts'

/** The kanji fields the quiz uses; only these are validated and kept. */
export type QuizKanji = Pick<
  Kanji,
  | 'character'
  | 'meanings'
  | 'meaningLanguage'
  | 'onReadings'
  | 'kunReadings'
  | 'strokeCount'
  | 'introductionRank'
>

/** The word fields the legacy import checks a word against; only these are validated and kept. */
export type WordForm = Pick<Word, 'rank' | 'kanjiForm' | 'reading'>

export async function loadKanji(): Promise<readonly QuizKanji[]> {
  return parseKanjiList(await fetchReferenceData('kanji'))
}

export async function loadWordForms(): Promise<readonly WordForm[]> {
  return parseWordForms(await fetchReferenceData('words'))
}

async function fetchReferenceData(name: 'kanji' | 'words'): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`)
  if (!response.ok) throw new Error(`Cannot load ${name} reference data: HTTP ${response.status}`)
  return response.json()
}

/** Validates the kanji reference data: it crosses a boundary, so nothing is trusted. */
export function parseKanjiList(data: unknown): readonly QuizKanji[] {
  return parseList(data, 'kanji', parseKanji)
}

/** Validates the word reference data, like the kanji. */
export function parseWordForms(data: unknown): readonly WordForm[] {
  return parseList(data, 'word', parseWordForm)
}

function parseList<T>(data: unknown, name: string, parse: (entry: unknown) => T): readonly T[] {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`Invalid ${name} reference data: expected a non-empty array`)
  }
  return data.map((entry: unknown, index) => {
    try {
      return parse(entry)
    } catch (error) {
      throw new Error(`Invalid ${name} reference data at index ${index}`, { cause: error })
    }
  })
}

function parseWordForm(entry: unknown): WordForm {
  if (typeof entry !== 'object' || entry === null) throw new Error('expected an object')
  const fields = entry as Record<string, unknown>
  return {
    rank: positiveInteger(fields.rank, 'rank'),
    kanjiForm: fields.kanjiForm === null ? null : nonEmptyString(fields.kanjiForm, 'kanjiForm'),
    reading: nonEmptyString(fields.reading, 'reading'),
  }
}

function parseKanji(entry: unknown): QuizKanji {
  if (typeof entry !== 'object' || entry === null) throw new Error('expected an object')
  const fields = entry as Record<string, unknown>
  const meaningLanguage = fields.meaningLanguage
  if (meaningLanguage !== 'fr' && meaningLanguage !== 'en') {
    throw new Error('meaningLanguage: expected "fr" or "en"')
  }
  return {
    character: nonEmptyString(fields.character, 'character'),
    meanings: stringArray(fields.meanings, 'meanings', { nonEmpty: true }),
    meaningLanguage,
    onReadings: stringArray(fields.onReadings, 'onReadings', { nonEmpty: false }),
    kunReadings: stringArray(fields.kunReadings, 'kunReadings', { nonEmpty: false }),
    strokeCount: positiveInteger(fields.strokeCount, 'strokeCount'),
    introductionRank: positiveInteger(fields.introductionRank, 'introductionRank'),
  }
}

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value === '')
    throw new Error(`${field}: expected a non-empty string`)
  return value
}

function stringArray(
  value: unknown,
  field: string,
  { nonEmpty }: { nonEmpty: boolean },
): readonly string[] {
  if (!Array.isArray(value) || (nonEmpty && value.length === 0)) {
    throw new Error(`${field}: expected ${nonEmpty ? 'a non-empty' : 'an'} array`)
  }
  return value.map((item: unknown) => nonEmptyString(item, field))
}

function positiveInteger(value: unknown, field: string): number {
  if (!Number.isInteger(value) || (value as number) < 1) {
    throw new Error(`${field}: expected a positive integer`)
  }
  return value as number
}
