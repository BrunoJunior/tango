import { describe, expect, it } from 'vitest'
import type { AnswerPath } from '../../card/review.ts'
import {
  interruptedSession,
  isFinished,
  scoreText,
  sessionScore,
  type SessionRecord,
} from '../session-record.ts'

describe('sessionScore', () => {
  it.each<[readonly AnswerPath[], number]>([
    [['L+'], 20],
    [['Q+'], 10],
    [['L-'], 0],
    [['Q-', '?'], 0],
    [['L+', 'Q+', 'L-', '?'], 7.5],
  ])('scores %j out of 20: a free recall counts 1, a multiple choice half', (paths, score) => {
    expect(sessionScore(paths)).toBe(score)
  })

  it('keeps the exact score, rounded for display only', () => {
    expect(sessionScore(['L+', 'L-', '?'])).toBeCloseTo(20 / 3, 12)
  })

  it('gives an exact score when there is one', () => {
    // 3 L+ and 1 Q+ out of 25: 3.5 × 20 / 25 is 2.8; dividing first gives 2.8000000000000003.
    const paths: AnswerPath[] = [
      ...Array<AnswerPath>(3).fill('L+'),
      'Q+',
      ...Array<AnswerPath>(21).fill('?'),
    ]

    expect(sessionScore(paths)).toBe(2.8)
  })

  it('refuses a session without answers', () => {
    expect(() => sessionScore([])).toThrow('A session without answers has no score')
  })
})

describe('interruptedSession', () => {
  // Evening of study day 2026-11-29.
  const now = new Date(2026, 10, 29, 20, 0)
  const multipleChoice = { choices: ['a', 'b', 'c', 'd'], answer: 'a' }
  const questions = ['kanji:一:meaning', 'word:25:jp_fr', 'kanji:二:meaning'].map((cardKey) => ({
    cardKey,
    multipleChoice,
  }))
  const interrupted: SessionRecord = {
    id: 'session-1',
    type: 'normal',
    startedAt: new Date(2026, 10, 29, 19, 0),
    questions,
  }

  function answers(count: number) {
    return questions
      .slice(0, count)
      .map(({ cardKey }, index) => ({ cardKey, answeredAt: new Date(2026, 10, 29, 19, index + 1) }))
  }

  it('resumes an interrupted session of the day at its first unanswered question', () => {
    expect(interruptedSession(interrupted, answers(1), now)).toEqual({
      kind: 'resumable',
      session: { id: 'session-1', questions, position: 1 },
    })
  })

  it('resumes a session interrupted before its first answer at its first question', () => {
    expect(interruptedSession(interrupted, [], now)).toEqual({
      kind: 'resumable',
      session: expect.objectContaining({ position: 0 }),
    })
  })

  it('finishes at its last answer a session of the day whose questions are all answered', () => {
    // Answers in any stored order: the latest one ends the session.
    const [first, second, last] = answers(3)
    if (!first || !second || !last) throw new Error('three answers expected')

    expect(interruptedSession(interrupted, [last, first, second], now)).toEqual({
      kind: 'answered',
      lastAnsweredAt: last.answeredAt,
    })
  })

  it('leaves a finished session alone', () => {
    const finished = { ...interrupted, endedAt: now, score: 20 }

    expect(interruptedSession(finished, answers(1), now)).toBeNull()
  })

  it('leaves alone a session stored without its questions', () => {
    const { id, type, startedAt } = interrupted

    expect(interruptedSession({ id, type, startedAt }, answers(3), now)).toBeNull()
  })

  it.each([
    ['partly', 1],
    ['fully', 3],
  ])('leaves alone a %s answered session started on a previous study day', (_, count) => {
    // 3:59 a.m. on November 29 still belongs to study day 2026-11-28.
    const lastNight = { ...interrupted, startedAt: new Date(2026, 10, 29, 3, 59) }

    expect(interruptedSession(lastNight, answers(count), now)).toBeNull()
  })

  it('resumes after midnight a session started the evening before, on the same study day', () => {
    const afterMidnight = new Date(2026, 10, 30, 1, 0)

    expect(interruptedSession(interrupted, [], afterMidnight)?.kind).toBe('resumable')
  })
})

describe('scoreText', () => {
  it.each([
    [50 / 3, '16,7 / 20'],
    [20, '20 / 20'],
    [7.5, '7,5 / 20'],
    [0, '0 / 20'],
  ])('shows %d with one decimal at most, French style: %s', (score, text) => {
    expect(scoreText(score)).toBe(text)
  })
})

describe('isFinished', () => {
  const started: SessionRecord = { id: 's', type: 'normal', startedAt: new Date(2026, 10, 30, 9) }

  it('holds for a session with its end and score', () => {
    expect(isFinished({ ...started, endedAt: new Date(2026, 10, 30, 9, 5), score: 0 })).toBe(true)
  })

  it('leaves out an interrupted session, without score', () => {
    expect(isFinished(started)).toBe(false)
  })
})
