/** A piece of a word: a kanji run with its reading, or kana shown as is. */
export interface FuriganaSegment {
  readonly text: string
  /** Present on kanji runs only. */
  readonly reading?: string
}

/**
 * Splits a kanji form into kanji runs and kana (regles.md §10): each kanji run gets the part of
 * the reading left once the kana around it are matched, so okurigana never appears in the
 * furigana and a compound gets one reading over the whole run. Throws when the reading matches
 * no split or several, so a word the rule cannot handle never ships.
 */
export function splitFurigana(kanjiForm: string, reading: string): readonly FuriganaSegment[] {
  const splits = matchRuns(toRuns(kanjiForm), reading)
  const [split] = splits
  if (!split) throw new Error(`cannot split ${kanjiForm} / ${reading}`)
  if (splits.length > 1) throw new Error(`ambiguous split of ${kanjiForm} / ${reading}`)
  return split
}

interface Run {
  readonly text: string
  readonly kanji: boolean
}

// ヶ abbreviates 箇 and is read like a kanji (ヶ月 かげつ); 々 is a Han character.
function isKanjiRunCharacter(character: string): boolean {
  return character === 'ヶ' || /\p{Script=Han}/u.test(character)
}

function toRuns(kanjiForm: string): readonly Run[] {
  const runs: Run[] = []
  for (const character of kanjiForm) {
    const kanji = isKanjiRunCharacter(character)
    const last = runs.at(-1)
    if (last?.kanji === kanji) runs[runs.length - 1] = { text: last.text + character, kanji }
    else runs.push({ text: character, kanji })
  }
  return runs
}

// Every way to match the runs against the whole reading: a kana run must appear as is, a kanji
// run takes one kana or more. Words have at most two kanji runs, so the search stays tiny.
function matchRuns(runs: readonly Run[], reading: string): FuriganaSegment[][] {
  const [run, ...rest] = runs
  if (!run) return reading === '' ? [[]] : []
  if (!run.kanji) {
    if (!reading.startsWith(run.text)) return []
    return matchRuns(rest, reading.slice(run.text.length)).map((tail) => [
      { text: run.text },
      ...tail,
    ])
  }
  const splits: FuriganaSegment[][] = []
  for (let length = 1; length <= reading.length; length++) {
    for (const tail of matchRuns(rest, reading.slice(length))) {
      splits.push([{ text: run.text, reading: reading.slice(0, length) }, ...tail])
    }
  }
  return splits
}
