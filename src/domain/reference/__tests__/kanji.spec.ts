import { describe, expect, it } from 'vitest'
import { orderIntroduction, type JlptLevel, type KanjiEntry } from '../kanji.ts'

function entry(
  character: string,
  jlpt: JlptLevel | null = 'N1',
  frequencyRank: number | null = 100,
): KanjiEntry {
  return {
    character,
    meanings: ['meaning'],
    meaningLanguage: 'fr',
    onReadings: [],
    kunReadings: [],
    strokeCount: 1,
    jlpt,
    frequencyRank,
    parts: [],
  }
}

function introductionOrder(
  entries: readonly KanjiEntry[],
  words: readonly { rank: number; prerequisiteKanji: readonly string[] }[] = [],
): string[] {
  return orderIntroduction(entries, words).map((kanji) => kanji.character)
}

describe('orderIntroduction', () => {
  it('numbers kanji from 1 in introduction order', () => {
    const kanji = orderIntroduction([entry('二', 'N4'), entry('一', 'N5')], [])
    expect(kanji.map(({ character, introductionRank }) => [character, introductionRank])).toEqual([
      ['一', 1],
      ['二', 2],
    ])
  })

  it('keeps the entry fields', () => {
    const [kanji] = orderIntroduction([entry('一')], [])
    expect(kanji).toMatchObject(entry('一'))
  })

  it('introduces kanji in order of first appearance in words, by word rank', () => {
    const words = [
      { rank: 2, prerequisiteKanji: ['日', '本'] },
      { rank: 1, prerequisiteKanji: ['人', '日'] },
    ]
    const entries = [entry('本', 'N5', 1), entry('日', 'N5', 2), entry('人', 'N5', 3)]
    expect(introductionOrder(entries, words)).toEqual(['人', '日', '本'])
  })

  it('puts kanji found in words before the others', () => {
    const words = [{ rank: 1, prerequisiteKanji: ['鬱'] }]
    expect(introductionOrder([entry('一', 'N5', 1), entry('鬱', null, null)], words)).toEqual([
      '鬱',
      '一',
    ])
  })

  it('orders kanji absent from words by JLPT level, N5 to N1, then without level', () => {
    const entries = [entry('a', null), entry('b', 'N1'), entry('c', 'N3'), entry('d', 'N5')]
    expect(introductionOrder(entries)).toEqual(['d', 'c', 'b', 'a'])
  })

  it('ranks JLPT level above frequency rank', () => {
    expect(introductionOrder([entry('a', 'N4', 1), entry('b', 'N5', 500)])).toEqual(['b', 'a'])
  })

  it('then by frequency rank, without rank last', () => {
    const entries = [entry('a', 'N2', null), entry('b', 'N2', 30), entry('c', 'N2', 4)]
    expect(introductionOrder(entries)).toEqual(['c', 'b', 'a'])
  })

  it('then by character', () => {
    const entries = [entry('c', 'N2', null), entry('a', 'N2', null), entry('b', 'N2', null)]
    expect(introductionOrder(entries)).toEqual(['a', 'b', 'c'])
  })
})
