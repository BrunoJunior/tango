import { describe, expect, it } from 'vitest'
import { composeSession, KANJI_PER_SESSION } from '../session.ts'

/** Distinct characters, listed in introduction order. */
const CHARACTERS = Array.from({ length: 30 }, (_, index) => String.fromCodePoint(0x4e00 + index))

function kanjiList(
  characters: readonly string[],
): { character: string; introductionRank: number }[] {
  return characters.map((character, index) => ({ character, introductionRank: index + 1 }))
}

function meaningKeys(characters: readonly string[]): Set<string> {
  return new Set(characters.map((character) => `kanji:${character}:meaning`))
}

function sessionCharacters(...args: Parameters<typeof composeSession>): string[] {
  return composeSession(...args).map((entry) => entry.character)
}

describe('composeSession', () => {
  it('takes the first 20 kanji in introduction order', () => {
    expect(KANJI_PER_SESSION).toBe(20)
    expect(sessionCharacters(kanjiList(CHARACTERS), new Set())).toEqual(CHARACTERS.slice(0, 20))
  })

  it('follows the introduction rank, not the input order', () => {
    const kanji = kanjiList(CHARACTERS.slice(0, 3))

    expect(sessionCharacters([...kanji].reverse(), new Set())).toEqual(CHARACTERS.slice(0, 3))
  })

  it('skips the kanji whose meaning card was already reviewed today', () => {
    const reviewedToday = meaningKeys([CHARACTERS[0] ?? '', CHARACTERS[2] ?? ''])

    expect(sessionCharacters(kanjiList(CHARACTERS), reviewedToday)).toEqual([
      CHARACTERS[1],
      ...CHARACTERS.slice(3, 22),
    ])
  })

  it('ignores reviewed cards of other kinds', () => {
    const kanji = kanjiList(CHARACTERS.slice(0, 1))

    expect(composeSession(kanji, new Set(['word:1:jp_fr']))).toEqual(kanji)
  })

  it('returns fewer kanji when fewer are left to review', () => {
    const [first = '', second = '', third = ''] = CHARACTERS

    expect(sessionCharacters(kanjiList([first, second, third]), meaningKeys([second]))).toEqual([
      first,
      third,
    ])
  })
})
