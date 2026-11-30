import { describe, expect, it } from 'vitest'
import { answerPath, createReview, rating } from '../review.ts'

describe('answerPath', () => {
  it('maps "Je sais" then "J\'avais juste" to L+', () => {
    expect(answerPath({ claim: 'know', wasRight: true })).toBe('L+')
  })

  it('maps "Je sais" then "J\'avais faux" to L-', () => {
    expect(answerPath({ claim: 'know', wasRight: false })).toBe('L-')
  })

  it('maps "Pas sûr" then the right choice to Q+', () => {
    expect(answerPath({ claim: 'unsure', wasRight: true })).toBe('Q+')
  })

  it('maps "Pas sûr" then a wrong choice to Q-', () => {
    expect(answerPath({ claim: 'unsure', wasRight: false })).toBe('Q-')
  })

  it('maps "Je ne sais pas" to ?', () => {
    expect(answerPath({ claim: 'dontKnow' })).toBe('?')
  })
})

describe('createReview', () => {
  const answeredAt = new Date(2026, 10, 29, 14, 30)
  const base = {
    cardKey: 'kanji:言:meaning',
    sessionId: 'session-1',
    path: 'L+',
    answeredAt,
  } as const

  it('keeps every field and the typed answer, and rates the answer path', () => {
    expect(createReview({ ...base, typedAnswer: 'dire' })).toEqual({
      cardKey: 'kanji:言:meaning',
      sessionId: 'session-1',
      path: 'L+',
      rating: 'Good',
      answeredAt,
      typedAnswer: 'dire',
    })
  })

  it('rates a failed answer path Again', () => {
    expect(createReview({ ...base, path: '?', typedAnswer: '' }).rating).toBe('Again')
  })

  it('trims the typed answer', () => {
    expect(createReview({ ...base, typedAnswer: '  dire \n' }).typedAnswer).toBe('dire')
  })

  it.each(['', '   ', '\t\n'])('omits an empty typed answer (%j)', (typedAnswer) => {
    expect(createReview({ ...base, typedAnswer })).not.toHaveProperty('typedAnswer')
  })
})

describe('rating', () => {
  it.each([
    ['L+', 'Good'],
    ['Q+', 'Hard'],
    ['L-', 'Again'],
    ['Q-', 'Again'],
    ['?', 'Again'],
  ] as const)('maps the answer path %s to %s', (path, expected) => {
    expect(rating(path)).toBe(expected)
  })
})
