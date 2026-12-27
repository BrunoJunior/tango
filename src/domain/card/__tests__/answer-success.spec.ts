import { describe, expect, it } from 'vitest'
import { successByCard } from '../answer-success.ts'
import type { AnswerPath } from '../review.ts'

function answer(cardKey: string, path: AnswerPath) {
  return { cardKey, path }
}

describe('successByCard', () => {
  it('counts the answers of each card not rated Again, Q+ included', () => {
    const success = successByCard([
      answer('kanji:一:meaning', 'L+'),
      answer('word:1:jp_fr', 'L-'),
      answer('kanji:一:meaning', 'Q+'),
      answer('kanji:一:meaning', '?'),
      answer('word:1:jp_fr', 'Q-'),
    ])

    expect(success).toEqual(
      new Map([
        ['kanji:一:meaning', { right: 2, answers: 3 }],
        ['word:1:jp_fr', { right: 0, answers: 2 }],
      ]),
    )
  })

  it('leaves out a card without answers', () => {
    expect(successByCard([])).toEqual(new Map())
  })
})
