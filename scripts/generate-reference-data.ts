// Builds the reference JSON shipped with the app (generated/) from the source files. The app imports
// it as asset URLs, so Vite gives each file a hashed name (D122).
// Run by `npm run build` and `npm run dev`, so the shipped data always matches the sources.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { orderIntroduction } from '../src/domain/reference/kanji.ts'
import { buildWords } from '../src/domain/reference/word.ts'
import { toKanjiFile, toWordsFile } from '../src/infrastructure/reference-format.ts'
import {
  addFrenchMeanings,
  addPartMeanings,
  parseFrenchMeanings,
  parseKanjiJsonl,
  parseParticleNotes,
  parseRadicals,
  parseWordsCsv,
} from './reference-sources.ts'

const root = new URL('..', import.meta.url)
const outputDirectory = new URL('generated/', root)

function readSource<T>(file: string, parse: (text: string) => T): T {
  try {
    return parse(readFileSync(new URL(file, root), 'utf8'))
  } catch (error) {
    throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    })
  }
}

const kanjidicEntries = readSource('joyo-kanji.jsonl', parseKanjiJsonl)
const translatedEntries = readSource('kanji-meanings-fr.json', (text) =>
  addFrenchMeanings(kanjidicEntries, parseFrenchMeanings(text)),
)
const entries = readSource('radicals-fr.json', (text) =>
  addPartMeanings(translatedEntries, parseRadicals(text)),
)
const rows = readSource('japonais_2000_mots_frequents.csv', parseWordsCsv)
const particleNotes = readSource('particle-notes.json', parseParticleNotes)
const words = buildWords(rows, new Set(entries.map((entry) => entry.character)), particleNotes)
const kanji = orderIntroduction(entries, words)

mkdirSync(outputDirectory, { recursive: true })
writeFileSync(new URL('kanji.json', outputDirectory), JSON.stringify(toKanjiFile(kanji)))
writeFileSync(new URL('words.json', outputDirectory), JSON.stringify(toWordsFile(words)))
console.log(`Reference data: ${kanji.length} kanji and ${words.length} words in generated/`)
