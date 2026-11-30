import { describe, expect, it } from 'vitest'
import { hasFreeText, legacyQuizDate, parseLegacyHistory } from '../legacy-history.ts'

describe('parseLegacyHistory', () => {
  it('gives one result per quiz, in quiz order', () => {
    expect(parseLegacyHistory('1:L+ 2:L- 2:Q+ 3b:? 3b:Q- 5:L+')).toEqual([
      { quiz: '1', rating: 'Good' },
      { quiz: '2', rating: 'Again' },
      { quiz: '3b', rating: 'Again' },
      { quiz: '5', rating: 'Good' },
    ])
  })

  it.each([
    ['L+', 'Good'],
    ['L~ Q+', 'Hard'],
    ['L~ Q?', 'Again'],
    ['L~ Q-', 'Again'],
    ['L- Q+', 'Again'],
    ['L- Q-', 'Again'],
    ['L- Q+ Q?', 'Again'],
    ['L-', 'Again'],
    ['? Q+', 'Again'],
    ['? Q?', 'Again'],
    ['? Q-', 'Again'],
    ['?', 'Again'],
  ])('rates the codes "%s" of a quiz %s', (codes, rating) => {
    const history = codes
      .split(' ')
      .map((code) => `4:${code}`)
      .join(' ')

    expect(parseLegacyHistory(history)).toEqual([{ quiz: '4', rating }])
  })

  it('ignores the free text around the tokens, a bare "?" included', () => {
    expect(parseLegacyHistory('3:L~ lecture ok sens ? 3:Q? 4:L+')).toEqual([
      { quiz: '3', rating: 'Again' },
      { quiz: '4', rating: 'Good' },
    ])
    expect(parseLegacyHistory('3b:L- lecture (にち) 3b:Q+ 5:L+')).toEqual([
      { quiz: '3b', rating: 'Again' },
      { quiz: '5', rating: 'Good' },
    ])
  })

  it.each([
    ['', 'aucun jeton <quiz>:<code>'],
    ['sens ?', 'aucun jeton <quiz>:<code>'],
    ['6:L+', 'quiz inconnu « 6 »'],
    ['3c:L+', 'quiz inconnu « 3c »'],
    ['1:L', 'code inconnu « L »'],
    ['1:Q+?', 'code inconnu « Q+? »'],
    ['1:Q+', 'quiz 1 : combinaison de codes non prévue « Q+ »'],
    ['1:L~', 'quiz 1 : combinaison de codes non prévue « L~ »'],
    ['1:L~ 1:Q+ 1:Q+', 'quiz 1 : combinaison de codes non prévue « L~ Q+ Q+ »'],
    ['1:L+ 1:Q+', 'quiz 1 : combinaison de codes non prévue « L+ Q+ »'],
    ['1:L- 1:L+', 'quiz 1 : combinaison de codes non prévue « L- L+ »'],
    ['1:Q+ 1:L-', 'quiz 1 : combinaison de codes non prévue « Q+ L- »'],
    ['4:L+ 3:L+', 'quiz 3 après le quiz 4'],
    ['3:L- 4:L+ 3:Q+', 'quiz 3 après le quiz 4'],
    ['3b:L+ 3:L+', 'quiz 3 après le quiz 3b'],
  ])('rejects the history "%s"', (history, message) => {
    expect(() => parseLegacyHistory(history)).toThrow(message)
  })
})

describe('hasFreeText', () => {
  it('tells whether text surrounds the tokens', () => {
    expect(hasFreeText('1:L+ 5:L+')).toBe(false)
    expect(hasFreeText('3:L~ lecture ok sens ? 3:Q? 4:L+')).toBe(true)
  })
})

describe('legacyQuizDate', () => {
  it('dates the quizzes from the legacy schedule, local time', () => {
    expect(legacyQuizDate('1')).toEqual(new Date(2026, 10, 25, 9, 0))
    expect(legacyQuizDate('2')).toEqual(new Date(2026, 10, 26, 9, 0))
    expect(legacyQuizDate('3')).toEqual(new Date(2026, 10, 27, 9, 0))
    expect(legacyQuizDate('4')).toEqual(new Date(2026, 10, 28, 9, 0))
    expect(legacyQuizDate('5')).toEqual(new Date(2026, 10, 28, 19, 0))
  })

  it('plays 3b right after 3, the same day', () => {
    expect(legacyQuizDate('3b')).toEqual(new Date(2026, 10, 27, 10, 0))
  })
})
