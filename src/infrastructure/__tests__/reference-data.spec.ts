import { describe, expect, it } from 'vitest'
import { parseKanjiList } from '../reference-data.ts'

const VALID = {
  character: '言',
  meanings: ['dire'],
  meaningLanguage: 'fr',
  onReadings: ['ゲン', 'ゴン'],
  kunReadings: [],
  strokeCount: 7,
  jlpt: 'N4',
  frequencyRank: 83,
  parts: ['言'],
  introductionRank: 1,
}

function errorChain(run: () => unknown): string {
  try {
    run()
  } catch (error) {
    const messages: string[] = []
    for (let current: unknown = error; current instanceof Error; current = current.cause) {
      messages.push(current.message)
    }
    return messages.join(' / ')
  }
  throw new Error('expected an error')
}

describe('parseKanjiList', () => {
  it('keeps only the fields the quiz uses', () => {
    expect(parseKanjiList([VALID])).toEqual([
      {
        character: '言',
        meanings: ['dire'],
        meaningLanguage: 'fr',
        onReadings: ['ゲン', 'ゴン'],
        kunReadings: [],
        strokeCount: 7,
        introductionRank: 1,
      },
    ])
  })

  it.each([null, {}, []])('rejects anything but a non-empty array (%j)', (data) => {
    expect(() => parseKanjiList(data)).toThrow('expected a non-empty array')
  })

  it.each([
    ['a non-object entry', 'x', 'expected an object'],
    ['a missing character', { ...VALID, character: undefined }, 'character'],
    ['an empty character', { ...VALID, character: '' }, 'character'],
    ['no meaning', { ...VALID, meanings: [] }, 'meanings'],
    ['a non-string meaning', { ...VALID, meanings: [1] }, 'meanings'],
    ['an unknown meaning language', { ...VALID, meaningLanguage: 'de' }, 'meaningLanguage'],
    ['missing readings', { ...VALID, onReadings: undefined }, 'onReadings'],
    ['an empty reading', { ...VALID, kunReadings: [''] }, 'kunReadings'],
    ['a fractional stroke count', { ...VALID, strokeCount: 1.5 }, 'strokeCount'],
    ['a zero introduction rank', { ...VALID, introductionRank: 0 }, 'introductionRank'],
  ])('rejects %s and says where', (_, entry, field) => {
    const message = errorChain(() => parseKanjiList([VALID, entry]))

    expect(message).toContain('at index 1')
    expect(message).toContain(field)
  })
})
