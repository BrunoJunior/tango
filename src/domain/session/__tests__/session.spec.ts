import { describe, expect, it } from 'vitest'
import type { Card } from '../../card/card.ts'
import {
  composeSession,
  itemsByCardKey,
  mostFailedItems,
  newItemsToday,
  resumedItems,
  sessionSize,
  shuffle,
  studyListItems,
} from '../session.ts'
import { DEFAULT_SETTINGS } from '../../settings/settings.ts'

/** Distinct characters, listed in introduction order. */
const CHARACTERS = Array.from({ length: 80 }, (_, index) => String.fromCodePoint(0x4e00 + index))
const KANJI = kanjiList(CHARACTERS)

// Evening of study day 2026-11-29.
const NOW = new Date(2026, 10, 29, 20, 0)
const YESTERDAY = new Date(2026, 10, 28, 20, 0)

function kanjiList(
  characters: readonly string[],
): { character: string; introductionRank: number }[] {
  return characters.map((character, index) => ({ character, introductionRank: index + 1 }))
}

function character(index: number): string {
  const found = CHARACTERS[index]
  if (found === undefined) throw new Error(`no character at index ${index}`)
  return found
}

function card(cardKey: string, fields: Partial<Card> = {}): Card {
  return {
    cardKey,
    state: 'review',
    due: new Date(2026, 10, 30, 20, 0),
    stability: 1,
    difficulty: 5,
    scheduledDays: 1,
    learningSteps: 0,
    reps: 2,
    lapses: 0,
    lastReview: YESTERDAY,
    lastRating: 'Good',
    ...fields,
  }
}

function kanjiCard(index: number, fields: Partial<Card> = {}): Card {
  return card(`kanji:${character(index)}:meaning`, fields)
}

function wordCard(rank: number, fields: Partial<Card> = {}): Card {
  return card(`word:${rank}:jp_fr`, fields)
}

function frJpCard(rank: number, fields: Partial<Card> = {}): Card {
  return card(`word:${rank}:fr_jp`, fields)
}

function readingCard(rank: number, fields: Partial<Card> = {}): Card {
  return card(`word:${rank}:reading`, fields)
}

/**
 * Words of ranks 1 to `count`, in CSV order; kana words, without reading facet, unless prerequisite
 * kanji are given.
 */
function wordList(
  count: number,
  prerequisiteKanji: readonly string[] = [],
): { rank: number; prerequisiteKanji: readonly string[] }[] {
  return Array.from({ length: count }, (_, index) => ({ rank: index + 1, prerequisiteKanji }))
}

const WORDS = wordList(30)

function kanjiKeys(from: number, to: number): string[] {
  return CHARACTERS.slice(from, to).map((entry) => `kanji:${entry}:meaning`)
}

function wordKeys(from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_, index) => `word:${from + index}:jp_fr`)
}

function sessionKeys(...args: Parameters<typeof composeSession>): string[] {
  return composeSession(...args).map((item) => item.cardKey)
}

/** A kanji card due at `due`, answered on an earlier day. */
function dueCard(index: number, due: Date): Card {
  return kanjiCard(index, { due })
}

/** A kanji card answered for the first time at `answeredAt`. */
function firstAnsweredCard(index: number, answeredAt: Date): Card {
  return kanjiCard(index, { reps: 1, lastReview: answeredAt, due: new Date(2026, 11, 2, 20, 0) })
}

/** Characters of a session composed without words. */
function sessionCharacters(
  kanji: Parameters<typeof composeSession>[0],
  cards: readonly Card[],
  now: Date,
): string[] {
  return composeSession(kanji, [], cards, DEFAULT_SETTINGS, 0, now).map((item) =>
    item.kind === 'kanji' ? item.kanji.character : item.cardKey,
  )
}

describe('composeSession', () => {
  it('takes 20 new kanji in introduction order when nothing was answered yet', () => {
    expect(sessionCharacters(KANJI, [], NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('follows the introduction rank, not the input order', () => {
    expect(sessionCharacters([...KANJI].reverse(), [], NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('puts the due reviews first, the most overdue first', () => {
    const cards = [
      dueCard(40, new Date(2026, 10, 28, 9, 0)),
      dueCard(41, new Date(2026, 10, 25, 9, 0)),
      dueCard(42, new Date(2026, 10, 29, 23, 0)),
    ]

    expect(sessionCharacters(KANJI, cards, NOW).slice(0, 3)).toEqual([
      character(41),
      character(40),
      character(42),
    ])
  })

  it('breaks due date ties by introduction order', () => {
    const sameDue = new Date(2026, 10, 28, 19, 0)
    const cards = [dueCard(5, sameDue), dueCard(3, sameDue)]

    expect(sessionCharacters(KANJI, cards, NOW).slice(0, 2)).toEqual([character(3), character(5)])
  })

  it('adds the remaining daily quota of new kanji after the due reviews', () => {
    const cards = [dueCard(0, YESTERDAY), dueCard(1, YESTERDAY)]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual([
      character(0),
      character(1),
      ...CHARACTERS.slice(2, 22),
    ])
  })

  it('leaves out the cards not due yet', () => {
    const cards = [kanjiCard(0, { due: new Date(2026, 10, 30, 4, 0) })]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(1, 21))
  })

  it('takes a card due before the 4 a.m. rollover as due today', () => {
    const cards = [kanjiCard(0, { due: new Date(2026, 10, 30, 3, 59) })]

    expect(sessionCharacters(KANJI, cards, NOW)[0]).toBe(character(0))
  })

  it('takes the new kanji from those with no card yet', () => {
    const cards = [kanjiCard(0), kanjiCard(2)]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual([character(1), ...CHARACTERS.slice(3, 22)])
  })

  it('deducts the kanji first answered today from the daily quota', () => {
    const cards = [
      firstAnsweredCard(0, new Date(2026, 10, 29, 9, 0)),
      firstAnsweredCard(1, new Date(2026, 10, 29, 9, 1)),
    ]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(2, 20))
  })

  it('does not deduct a due card reviewed today from the quota', () => {
    const cards = [kanjiCard(0, { reps: 3, lastReview: new Date(2026, 10, 29, 9, 0) })]

    expect(sessionCharacters(KANJI, cards, NOW)).toHaveLength(20)
  })

  it('does not deduct the kanji first answered on an earlier study day', () => {
    // 3:59 a.m. still belongs to study day 2026-11-28.
    const cards = [firstAnsweredCard(0, new Date(2026, 10, 29, 3, 59))]

    expect(sessionCharacters(KANJI, cards, NOW)).toHaveLength(20)
  })

  it('counts a first answer after midnight for the study day before 4 a.m.', () => {
    const lateNight = new Date(2026, 10, 30, 1, 0)
    const cards = [firstAnsweredCard(0, new Date(2026, 10, 29, 22, 0))]

    expect(sessionCharacters(KANJI, cards, lateNight)).toHaveLength(19)
  })

  it('adds no new kanji once the daily quota is used up', () => {
    const answeredToday = Array.from({ length: 20 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )
    const due = dueCard(30, YESTERDAY)

    expect(sessionCharacters(KANJI, [...answeredToday, due], NOW)).toEqual([character(30)])
  })

  it('is empty when nothing is due and the daily quota is used up', () => {
    const answeredToday = Array.from({ length: 20 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )

    expect(composeSession(KANJI, [], answeredToday, DEFAULT_SETTINGS, 0, NOW)).toEqual([])
  })

  it('caps the session at 50 questions, the due reviews filling it first', () => {
    const due = Array.from({ length: 40 }, (_, index) => dueCard(index, YESTERDAY))

    expect(sessionCharacters(KANJI, due, NOW)).toEqual(CHARACTERS.slice(0, 50))
  })

  it('keeps the most overdue reviews when more than 50 are due', () => {
    const due = Array.from({ length: 60 }, (_, index) =>
      dueCard(index, new Date(2026, 10, 28, 0, 60 - index)),
    )

    expect(sessionCharacters(KANJI, due, NOW)).toEqual(CHARACTERS.slice(10, 60).reverse())
  })

  it('ignores the cards of other kinds', () => {
    const cards = [
      card('word:1:jp_fr', { due: YESTERDAY }),
      card('word:2:jp_fr', { reps: 1, lastReview: new Date(2026, 10, 29, 9, 0) }),
    ]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('returns fewer new kanji when fewer are left to learn', () => {
    const kanji = kanjiList(CHARACTERS.slice(0, 3))

    expect(sessionCharacters(kanji, [kanjiCard(1)], NOW)).toEqual([character(0), character(2)])
  })
})

describe('composeSession with settings', () => {
  it('takes the daily quotas of new kanji and words from the settings', () => {
    const settings = { ...DEFAULT_SETTINGS, dailyNewKanji: 3, dailyNewWords: 2 }

    expect(sessionKeys(KANJI, WORDS, [], settings, 0, NOW)).toEqual([
      ...wordKeys(1, 2),
      ...kanjiKeys(0, 3),
    ])
  })

  it('adds no new item with quotas of 0, but keeps the due reviews', () => {
    const settings = { ...DEFAULT_SETTINGS, dailyNewKanji: 0, dailyNewWords: 0 }

    expect(sessionKeys(KANJI, WORDS, [dueCard(5, YESTERDAY)], settings, 0, NOW)).toEqual(
      kanjiKeys(5, 6),
    )
  })

  it('adds no new kanji when the quota is lowered below those already answered today', () => {
    const answeredToday = Array.from({ length: 5 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )
    const settings = { ...DEFAULT_SETTINGS, dailyNewKanji: 3 }

    expect(composeSession(KANJI, [], answeredToday, settings, 0, NOW)).toEqual([])
  })

  it('caps the session at the maximum session size of the settings', () => {
    const due = Array.from({ length: 15 }, (_, index) => dueCard(index, YESTERDAY))
    const settings = { ...DEFAULT_SETTINGS, maxSessionQuestions: 12 }

    expect(sessionKeys(KANJI, WORDS, due, settings, 0, NOW)).toEqual(kanjiKeys(0, 12))
    expect(sessionSize(KANJI, WORDS, due, settings, 0, NOW)).toEqual({
      questions: 12,
      available: 45,
    })
  })
})

describe('composeSession with words', () => {
  it('adds 10 new words in CSV order before the 20 new kanji when nothing was answered yet', () => {
    expect(sessionKeys(KANJI, [...WORDS].reverse(), [], DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(0, 20),
    ])
  })

  it('returns each word with its kind, card key and reference entry', () => {
    const word = { rank: 1, prerequisiteKanji: [] }

    expect(composeSession([], [word], [], DEFAULT_SETTINGS, 0, NOW)).toEqual([
      { kind: 'word', facet: 'jp_fr', cardKey: 'word:1:jp_fr', word },
    ])
  })

  it('takes the new words among the unlocked ones only', () => {
    const words = [
      { rank: 1, prerequisiteKanji: [character(0)] },
      { rank: 2, prerequisiteKanji: [] },
      { rank: 3, prerequisiteKanji: [character(1)] },
    ]
    const cards = [kanjiCard(0, { stability: 7 }), kanjiCard(1, { stability: 6 })]

    expect(sessionKeys(KANJI, words, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(1, 2),
      ...kanjiKeys(2, 22),
    ])
  })

  it('counts the word quota among the unlocked words, after the locked ones are skipped', () => {
    const words = [...wordList(5, [character(79)]), ...wordList(20).slice(5)]

    expect(sessionKeys(KANJI, words, [], DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(6, 15),
      ...kanjiKeys(0, 20),
    ])
  })

  it('never unlocks a word with a kanji that is new in the same session', () => {
    const words = [{ rank: 1, prerequisiteKanji: [character(0)] }]

    expect(sessionKeys(KANJI, words, [], DEFAULT_SETTINGS, 0, NOW)).toEqual(kanjiKeys(0, 20))
  })

  it('reviews a due word even when one of its kanji is no longer known', () => {
    const words = [{ rank: 1, prerequisiteKanji: [character(0)] }]
    const cards = [wordCard(1, { due: YESTERDAY }), kanjiCard(0, { lastRating: 'Again' })]

    expect(sessionKeys(KANJI, words, cards, DEFAULT_SETTINGS, 0, NOW)[0]).toBe('word:1:jp_fr')
  })

  it('sorts the due kanji and words together, the most overdue first', () => {
    const cards = [
      wordCard(2, { due: new Date(2026, 10, 27, 9, 0) }),
      kanjiCard(5, { due: new Date(2026, 10, 28, 9, 0) }),
      wordCard(1, { due: new Date(2026, 10, 28, 9, 0) }),
      kanjiCard(6, { due: new Date(2026, 10, 26, 9, 0) }),
    ]

    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW).slice(0, 4)).toEqual([
      ...kanjiKeys(6, 7),
      'word:2:jp_fr',
      ...kanjiKeys(5, 6),
      'word:1:jp_fr',
    ])
  })

  it('keeps the due kanji before the due words on a tie when more than 50 are due', () => {
    const cards = [
      ...Array.from({ length: 30 }, (_, index) => wordCard(index + 1, { due: YESTERDAY })),
      ...Array.from({ length: 30 }, (_, index) => dueCard(index, YESTERDAY)),
    ]

    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...kanjiKeys(0, 30),
      ...wordKeys(1, 20),
    ])
  })

  it('deducts the words first answered today from the word quota only', () => {
    const today = new Date(2026, 10, 29, 9, 0)
    const cards = [1, 2, 3].map((rank) =>
      wordCard(rank, { reps: 1, lastReview: today, due: new Date(2026, 11, 2, 9, 0) }),
    )

    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(4, 10),
      ...kanjiKeys(0, 20),
    ])
  })

  it('does not deduct the kanji first answered today from the word quota', () => {
    const today = new Date(2026, 10, 29, 9, 0)
    const cards = [0, 1].map((index) =>
      kanjiCard(index, { reps: 1, lastReview: today, due: new Date(2026, 11, 2, 9, 0) }),
    )

    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(2, 20),
    ])
  })

  it('leaves a fr_jp card answered today out of the word quota', () => {
    const cards = [
      wordCard(1, { stability: 7 }),
      frJpCard(1, { reps: 1, lastReview: new Date(2026, 10, 29, 9, 0) }),
    ]

    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(2, 11),
      ...kanjiKeys(0, 20),
    ])
  })

  it('asks a due fr_jp card among the due reviews, with its facet', () => {
    const word = { rank: 1, prerequisiteKanji: [] }
    const cards = [wordCard(1), frJpCard(1, { due: YESTERDAY })]

    expect(composeSession([], [word], cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      { kind: 'word', facet: 'fr_jp', cardKey: 'word:1:fr_jp', word },
    ])
  })

  it('never asks both facets of a word: on a tie of last reviews, the fr_jp card', () => {
    const cards = [
      wordCard(1, { due: new Date(2026, 10, 25, 9, 0) }),
      frJpCard(1, { due: new Date(2026, 10, 27, 9, 0) }),
      wordCard(2, { due: YESTERDAY }),
    ]

    expect(sessionKeys([], WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:fr_jp',
      'word:2:jp_fr',
      ...wordKeys(3, 12),
    ])
    expect(sessionSize([], WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 12,
      available: 12,
    })
  })

  it('never offers a word as new while its fr_jp card is due', () => {
    const cards = [frJpCard(1, { due: YESTERDAY })]

    expect(sessionKeys([], WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:fr_jp',
      ...wordKeys(2, 11),
    ])
  })

  it('gives the room left to the new words first, the new kanji taking what is left', () => {
    const due = Array.from({ length: 35 }, (_, index) => dueCard(index, YESTERDAY))

    // 15 places for 20 new kanji and 10 new words: 10 words and 5 kanji (D138).
    expect(sessionKeys(KANJI, WORDS, due, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...kanjiKeys(0, 35),
      ...wordKeys(1, 10),
      ...kanjiKeys(35, 40),
    ])
  })

  it('offers no new kanji when the new words fill the room left', () => {
    const due = Array.from({ length: 43 }, (_, index) => dueCard(index, YESTERDAY))

    // 7 places for 20 new kanji and 10 new words: 7 words.
    expect(sessionKeys(KANJI, WORDS, due, DEFAULT_SETTINGS, 0, NOW).slice(43)).toEqual(
      wordKeys(1, 7),
    )
  })

  it('leaves the whole room to the new kanji when no word is available', () => {
    const due = Array.from({ length: 35 }, (_, index) => dueCard(index, YESTERDAY))
    const lockedWords = wordList(10, [character(79)])

    expect(sessionKeys(KANJI, lockedWords, due, DEFAULT_SETTINGS, 0, NOW)).toEqual(kanjiKeys(0, 50))
  })
})

describe('composeSession with fr_jp cards', () => {
  /** A jp_fr card known (stability of 7 days or more), not due today. */
  function knownWordCard(rank: number, fields: Partial<Card> = {}): Card {
    return wordCard(rank, { stability: 7, ...fields })
  }

  function frJpKeys(from: number, to: number): string[] {
    return Array.from({ length: to - from + 1 }, (_, index) => `word:${from + index}:fr_jp`)
  }

  const knownWords = (count: number) =>
    Array.from({ length: count }, (_, index) => knownWordCard(index + 1))

  it('offers a new fr_jp item for each word whose jp_fr card is known or better', () => {
    const cards = [
      knownWordCard(1),
      wordCard(2, { stability: 6 }),
      knownWordCard(3, { stability: 30 }),
      knownWordCard(4, { lastRating: 'Again' }),
    ]

    expect(composeSession([], wordList(4), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      { kind: 'word', facet: 'fr_jp', cardKey: 'word:1:fr_jp', word: wordList(4)[0] },
      { kind: 'word', facet: 'fr_jp', cardKey: 'word:3:fr_jp', word: wordList(4)[2] },
    ])
  })

  it('introduces the eligible words in CSV order, at most the daily fr_jp quota', () => {
    const words = [...wordList(15)].reverse()

    expect(sessionKeys([], words, knownWords(15), DEFAULT_SETTINGS, 0, NOW)).toEqual(
      frJpKeys(1, 10),
    )
    expect(
      sessionKeys([], words, knownWords(15), { ...DEFAULT_SETTINGS, dailyNewFrJp: 3 }, 0, NOW),
    ).toEqual(frJpKeys(1, 3))
    expect(
      sessionKeys([], words, knownWords(15), { ...DEFAULT_SETTINGS, dailyNewFrJp: 0 }, 0, NOW),
    ).toEqual([])
  })

  it('deducts the fr_jp cards first answered today from the fr_jp quota only', () => {
    const today = new Date(2026, 10, 29, 9, 0)
    const answeredToday = [1, 2, 3, 4].map((rank) =>
      frJpCard(rank, { reps: 1, lastReview: today, due: new Date(2026, 11, 2, 9, 0) }),
    )

    // 6 fr_jp left today, and the 10 new words of the day: ranks 21 to 30 have no card.
    expect(
      sessionKeys([], WORDS, [...knownWords(20), ...answeredToday], DEFAULT_SETTINGS, 0, NOW),
    ).toEqual([...wordKeys(21, 30), ...frJpKeys(5, 10)])
  })

  it('does not deduct the jp_fr words first answered today from the fr_jp quota', () => {
    const today = new Date(2026, 10, 29, 9, 0)
    const cards = [
      ...knownWords(10),
      ...[11, 12].map((rank) =>
        wordCard(rank, { reps: 1, lastReview: today, due: new Date(2026, 11, 2, 9, 0) }),
      ),
    ]

    expect(sessionKeys([], wordList(12), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual(frJpKeys(1, 10))
  })

  it('waits for the jp_fr card of a word to be reviewed before offering its fr_jp item', () => {
    // Both facets of the word would be in the session (regles.md §1).
    const cards = [knownWordCard(1, { due: YESTERDAY }), knownWordCard(2)]

    expect(sessionKeys([], wordList(2), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:jp_fr',
      'word:2:fr_jp',
    ])
  })

  it('asks the facet of a word due alone, whichever was reviewed last', () => {
    // The fr_jp card was reviewed least recently, but only the jp_fr card is due.
    const cards = [
      knownWordCard(1, { due: YESTERDAY, lastReview: new Date(2026, 10, 25, 9, 0) }),
      frJpCard(1, { lastReview: new Date(2026, 10, 20, 9, 0) }),
      frJpCard(2, { due: YESTERDAY }),
      knownWordCard(2),
    ]

    expect(sessionKeys([], wordList(2), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:jp_fr',
      'word:2:fr_jp',
    ])
  })

  it('asks the facet reviewed least recently when both facets of a word are due', () => {
    const facets = (jpFrReview: Date, frJpReview: Date) => [
      knownWordCard(1, { due: YESTERDAY, lastReview: jpFrReview }),
      frJpCard(1, { due: YESTERDAY, lastReview: frJpReview }),
    ]
    const early = new Date(2026, 10, 20, 9, 0)
    const late = new Date(2026, 10, 22, 9, 0)

    expect(sessionKeys([], wordList(1), facets(early, late), DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:jp_fr',
    ])
    expect(sessionKeys([], wordList(1), facets(late, early), DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:fr_jp',
    ])
    // A tie goes to the fr_jp card.
    expect(sessionKeys([], wordList(1), facets(early, early), DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:fr_jp',
    ])
  })

  it('alternates the facets: one asked alone leaves the priority to the other', () => {
    // Day 1: the fr_jp card has the priority (reviewed on the 20th), but only the jp_fr card is due.
    const nextDay = new Date(2026, 10, 30, 20, 0)
    const frJp = frJpCard(1, { due: nextDay, lastReview: new Date(2026, 10, 20, 9, 0) })
    const dayOne = [knownWordCard(1, { due: YESTERDAY, lastReview: new Date(2026, 10, 21) }), frJp]
    expect(sessionKeys([], wordList(1), dayOne, DEFAULT_SETTINGS, 0, NOW)).toEqual(['word:1:jp_fr'])

    // Day 2: the jp_fr card, answered on day 1, is due again with the fr_jp card.
    const dayTwo = [knownWordCard(1, { due: NOW, lastReview: NOW }), frJp]
    expect(sessionKeys([], wordList(1), dayTwo, DEFAULT_SETTINGS, 0, nextDay)).toEqual([
      'word:1:fr_jp',
    ])
    // Day 3: answered on day 2, the fr_jp card gives the priority back.
    const dayThree = [dayTwo[0] as Card, frJpCard(1, { due: nextDay, lastReview: nextDay })]
    expect(
      sessionKeys([], wordList(1), dayThree, DEFAULT_SETTINGS, 0, new Date(2026, 11, 1, 20, 0)),
    ).toEqual(['word:1:jp_fr'])
  })

  it('chooses the facet of a word before the cap, so the cap never drops the word for the other', () => {
    // The jp_fr card has the priority and fits; the fr_jp card would fall beyond the cut (#75).
    const cards = [
      knownWordCard(1, {
        due: new Date(2026, 10, 25, 9, 0),
        lastReview: new Date(2026, 10, 15, 9, 0),
      }),
      ...Array.from({ length: 10 }, (_, index) => dueCard(index, new Date(2026, 10, 26, 9, 0))),
      frJpCard(1, { due: new Date(2026, 10, 27, 9, 0) }),
    ]
    const settings = { ...DEFAULT_SETTINGS, maxSessionQuestions: 10 }

    expect(sessionKeys(KANJI, wordList(1), cards, settings, 0, NOW)).toEqual([
      'word:1:jp_fr',
      ...kanjiKeys(0, 9),
    ])
    expect(sessionSize(KANJI, wordList(1), cards, settings, 0, NOW)).toEqual({
      questions: 10,
      available: 11 + 20,
    })
  })

  it('never asks a facet on the study day the other facet of the word was reviewed', () => {
    // The jp_fr card was answered this evening; the fr_jp card is due.
    const cards = [
      knownWordCard(1, { lastReview: NOW, due: new Date(2026, 11, 9, 20, 0) }),
      frJpCard(1, { due: YESTERDAY }),
    ]
    const beforeRollover = new Date(2026, 10, 30, 3, 59)
    const nextStudyDay = new Date(2026, 10, 30, 4, 0)

    expect(sessionKeys([], wordList(1), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([])
    expect(sessionSize([], wordList(1), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 0,
      available: 0,
    })
    expect(sessionKeys([], wordList(1), cards, DEFAULT_SETTINGS, 0, beforeRollover)).toEqual([])
    expect(sessionKeys([], wordList(1), cards, DEFAULT_SETTINGS, 0, nextStudyDay)).toEqual([
      'word:1:fr_jp',
    ])
  })

  it('never asks the jp_fr card on the study day the fr_jp card was reviewed', () => {
    // Both were due; the fr_jp card, reviewed least recently, was asked this evening (D103).
    const cards = [
      knownWordCard(1, { due: YESTERDAY }),
      frJpCard(1, { lastReview: NOW, due: new Date(2026, 11, 9, 20, 0) }),
    ]

    expect(sessionKeys([], wordList(1), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([])
    expect(
      sessionKeys([], wordList(1), cards, DEFAULT_SETTINGS, 0, new Date(2026, 10, 30, 4, 0)),
    ).toEqual(['word:1:jp_fr'])
  })

  it('offers a new fr_jp item on the study day after its jp_fr card was reviewed, not using the quota', () => {
    // Ranks 1 to 11 known, none due on the next study day; rank 1 answered this evening.
    const due = new Date(2026, 11, 9, 20, 0)
    const cards = wordList(11).map(({ rank }) =>
      knownWordCard(rank, { due, lastReview: rank === 1 ? NOW : YESTERDAY }),
    )
    const nextStudyDay = new Date(2026, 10, 30, 20, 0)

    expect(sessionKeys([], wordList(11), cards, DEFAULT_SETTINGS, 0, NOW)).toEqual(frJpKeys(2, 11))
    expect(sessionKeys([], wordList(11), cards, DEFAULT_SETTINGS, 0, nextStudyDay)).toEqual(
      frJpKeys(1, 10),
    )
  })

  it('gives the room left to the new words and fr_jp items first, the new kanji the rest', () => {
    const due = Array.from({ length: 30 }, (_, index) => dueCard(index, YESTERDAY))
    const settings = { ...DEFAULT_SETTINGS, dailyNewWords: 5, dailyNewFrJp: 5 }

    // 20 places for 20 new kanji, 5 new words and 5 new fr_jp: 5 words, 5 fr_jp and 10 kanji (D138).
    expect(sessionKeys(KANJI, WORDS, [...due, ...knownWords(10)], settings, 0, NOW)).toEqual([
      ...kanjiKeys(0, 30),
      ...wordKeys(11, 15),
      ...frJpKeys(1, 5),
      ...kanjiKeys(30, 40),
    ])
  })

  it('shares the room left by largest remainders, a tied place going to the words', () => {
    const due = Array.from({ length: 41 }, (_, index) => dueCard(index, YESTERDAY))

    // 9 places for 20 new kanji, 10 new words and 10 new fr_jp: 4.5 words and fr_jp each, the
    // place left to the words, none to the kanji.
    expect(
      sessionKeys(KANJI, WORDS, [...due, ...knownWords(10)], DEFAULT_SETTINGS, 0, NOW),
    ).toEqual([...kanjiKeys(0, 41), ...wordKeys(11, 15), ...frJpKeys(1, 4)])
  })

  it('counts the new fr_jp items with the rest, as many questions as the session composes', () => {
    for (const count of [0, 20, 30, 45, 60]) {
      const cards = [
        ...Array.from({ length: count }, (_, index) => dueCard(index, YESTERDAY)),
        ...knownWords(10),
        // Both facets due: one question.
        wordCard(11, { due: YESTERDAY }),
        frJpCard(11, { due: YESTERDAY }),
      ]

      expect(sessionSize(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual({
        questions: composeSession(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW).length,
        available: count + 1 + Math.min(20, KANJI.length - count) + 10 + 10,
      })
    }
  })
})

describe('composeSession with the daily review limit', () => {
  const LIMITED = { ...DEFAULT_SETTINGS, maxSessionQuestions: 200, dailyMaxReviews: 100 }
  const TWO_DAYS_AGO = new Date(2026, 10, 27, 20, 0)

  const dueKanji = (count: number) =>
    Array.from({ length: count }, (_, index) => dueCard(index, YESTERDAY))
  const dueWords = (count: number, due = YESTERDAY) =>
    Array.from({ length: count }, (_, index) => wordCard(index + 1, { due }))

  it('cuts the due reviews at the limit, the least overdue left for a later day', () => {
    const cards = [...dueKanji(80), ...dueWords(30, TWO_DAYS_AGO)]

    expect(sessionKeys(KANJI, WORDS, cards, LIMITED, 0, NOW)).toEqual([
      ...wordKeys(1, 30),
      ...kanjiKeys(0, 70),
    ])
  })

  it('offers no new item when the due reviews fill the limit', () => {
    const cards = [...dueKanji(70), ...dueWords(30)]

    // 10 new kanji are left to learn.
    expect(sessionKeys(KANJI, WORDS, cards, LIMITED, 0, NOW)).toEqual([
      ...kanjiKeys(0, 70),
      ...wordKeys(1, 30),
    ])
  })

  it('gives the places the due reviews leave to the new words first', () => {
    const cards = [...dueKanji(70), ...dueWords(20)]

    // 90 due, limit 100: 10 places for 10 new kanji and 10 new words, all to the words.
    expect(sessionKeys(KANJI, WORDS, cards, LIMITED, 0, NOW)).toEqual([
      ...kanjiKeys(0, 70),
      ...wordKeys(1, 20),
      ...wordKeys(21, 30),
    ])
  })

  it('gives the new kanji the places the new words leave', () => {
    const settings = { ...LIMITED, dailyNewKanji: 10 }

    // 1 place, then 15, for 10 new kanji and 10 new words.
    expect(sessionKeys(KANJI, WORDS, [], settings, 99, NOW)).toEqual(wordKeys(1, 1))
    expect(sessionKeys(KANJI, WORDS, [], settings, 85, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(0, 5),
    ])
  })

  it('shares the new items once, in the smaller of the room left today and the session size', () => {
    const settings = { ...LIMITED, maxSessionQuestions: 10 }

    // 14 places left today, 10 in the session: one share of 10 for 20 new kanji and 10 new words.
    expect(sessionKeys(KANJI, WORDS, [], settings, 86, NOW)).toEqual(wordKeys(1, 10))
    expect(sessionSize(KANJI, WORDS, [], settings, 86, NOW)).toEqual({
      questions: 10,
      available: 14,
    })
  })

  it('counts the answers already given today against the limit', () => {
    const cards = [...dueKanji(70), ...dueWords(20)]

    expect(sessionKeys(KANJI, WORDS, cards, LIMITED, 85, NOW)).toEqual(kanjiKeys(0, 15))
  })

  it('is empty once the limit is reached, or lowered below the answers of the day', () => {
    expect(sessionKeys(KANJI, WORDS, dueKanji(10), LIMITED, 100, NOW)).toEqual([])
    expect(sessionKeys(KANJI, WORDS, dueKanji(10), LIMITED, 120, NOW)).toEqual([])
    expect(sessionSize(KANJI, WORDS, dueKanji(10), LIMITED, 120, NOW)).toEqual({
      questions: 0,
      available: 0,
    })
  })

  it('counts in the session size only what the limit leaves, before the session cap', () => {
    const cards = [...dueKanji(70), ...dueWords(20)]

    expect(sessionSize(KANJI, WORDS, cards, LIMITED, 0, NOW)).toEqual({
      questions: 100,
      available: 100,
    })
    expect(
      sessionSize(KANJI, WORDS, cards, { ...LIMITED, maxSessionQuestions: 50 }, 0, NOW),
    ).toEqual({
      questions: 50,
      available: 100,
    })
    expect(sessionSize(KANJI, WORDS, cards, LIMITED, 95, NOW)).toEqual({
      questions: 5,
      available: 5,
    })
  })
})

describe('composeSession with reading cards', () => {
  /** Words written in kanji, each with a reading facet (D117). */
  const READING_WORDS = wordList(30, [character(0)])

  function readingKeys(from: number, to: number): string[] {
    return Array.from({ length: to - from + 1 }, (_, index) => `word:${from + index}:reading`)
  }

  /** jp_fr cards of ranks 1 to `count`, first answered yesterday, not due today. */
  const seenWords = (count: number) =>
    Array.from({ length: count }, (_, index) => wordCard(index + 1, { reps: 1 }))

  it('offers a new reading item for each word written in kanji, from the study day after its first jp_fr answer', () => {
    const due = new Date(2026, 11, 9, 20, 0)
    const cards = [wordCard(1, { reps: 1, due }), wordCard(2, { reps: 1, lastReview: NOW, due })]

    expect(composeSession([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      { kind: 'word', facet: 'reading', cardKey: 'word:1:reading', word: READING_WORDS[0] },
    ])
    expect(
      sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, new Date(2026, 10, 30, 4, 0)),
    ).toEqual(readingKeys(1, 2))
  })

  it('offers no reading item for a word without reading facet', () => {
    expect(sessionKeys([], wordList(1), [wordCard(1)], DEFAULT_SETTINGS, 0, NOW)).toEqual([])
  })

  it('introduces the words in CSV order, at most the daily reading quota of the settings', () => {
    const cards = seenWords(12)

    expect(sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual(
      readingKeys(1, 10),
    )
    expect(
      sessionKeys([], READING_WORDS, cards, { ...DEFAULT_SETTINGS, dailyNewReading: 3 }, 0, NOW),
    ).toEqual(readingKeys(1, 3))
  })

  it('deducts the reading cards first answered today from the reading quota only', () => {
    // Word 1: its reading answered this evening; word 30, kana, a new jp_fr word.
    const words = [...READING_WORDS.slice(0, 12), { rank: 30, prerequisiteKanji: [] }]
    const cards = [...seenWords(12), readingCard(1, { reps: 1, lastReview: NOW })]
    const settings = { ...DEFAULT_SETTINGS, dailyNewWords: 1 }

    expect(sessionKeys([], words, cards, settings, 0, NOW)).toEqual([
      'word:30:jp_fr',
      ...readingKeys(2, 10),
    ])
  })

  it('waits for the other facets of a word: no new reading while one is due', () => {
    const cards = [
      wordCard(1, { due: YESTERDAY }),
      wordCard(2),
      frJpCard(2, { due: YESTERDAY }),
      wordCard(3),
    ]

    expect(sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      'word:1:jp_fr',
      'word:2:fr_jp',
      'word:3:reading',
    ])
  })

  it('offers one new facet of a word per session: its fr_jp item, then its reading', () => {
    // Words 1 and 2 known: their new fr_jp items take the quota; word 3 gets its reading.
    const known = { stability: 7, due: new Date(2026, 11, 9, 20, 0) }
    const cards = [wordCard(1, known), wordCard(2, known), wordCard(3)]
    const settings = { ...DEFAULT_SETTINGS, dailyNewFrJp: 1 }

    expect(sessionKeys([], READING_WORDS, cards, settings, 0, NOW)).toEqual([
      'word:1:fr_jp',
      'word:2:reading',
      'word:3:reading',
    ])
  })

  it('asks the facet reviewed least recently of three due facets; on a tie fr_jp, then reading', () => {
    const facets = (jpFrReview: Date, frJpReview: Date, readingReview: Date) => [
      wordCard(1, { due: YESTERDAY, lastReview: jpFrReview }),
      frJpCard(1, { due: YESTERDAY, lastReview: frJpReview }),
      readingCard(1, { due: YESTERDAY, lastReview: readingReview }),
    ]
    const early = new Date(2026, 10, 20, 9, 0)
    const late = new Date(2026, 10, 22, 9, 0)
    const keys = (cards: Card[]) => sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, NOW)

    expect(keys(facets(early, late, late))).toEqual(['word:1:jp_fr'])
    expect(keys(facets(late, early, late))).toEqual(['word:1:fr_jp'])
    expect(keys(facets(late, late, early))).toEqual(['word:1:reading'])
    expect(keys(facets(early, early, early))).toEqual(['word:1:fr_jp'])
    expect(keys(facets(early, late, early))).toEqual(['word:1:reading'])
  })

  it('never asks a facet on the study day another facet of the word was reviewed', () => {
    const cards = [
      wordCard(1),
      frJpCard(1, { lastReview: NOW, due: new Date(2026, 11, 9, 20, 0) }),
      readingCard(1, { due: YESTERDAY }),
    ]

    expect(sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([])
    expect(
      sessionKeys([], READING_WORDS, cards, DEFAULT_SETTINGS, 0, new Date(2026, 10, 30, 4, 0)),
    ).toEqual(['word:1:reading'])
  })

  it('shares the room left between words, fr_jp and readings in proportion, before kanji', () => {
    // Ranks 1 to 10: kana words known, new fr_jp items; 11 to 20: words in kanji seen, new
    // readings; 21 to 30: new kana words.
    const words = [...wordList(10), ...READING_WORDS.slice(10, 20), ...wordList(30).slice(20)]
    const cards = [
      ...Array.from({ length: 30 }, (_, index) => dueCard(index, YESTERDAY)),
      ...wordList(10).map(({ rank }) => wordCard(rank, { stability: 7 })),
      ...wordList(20)
        .slice(10)
        .map(({ rank }) => wordCard(rank)),
    ]

    // 20 places for 20 kanji, 10 words, 10 fr_jp and 10 readings: 7 words, 7 fr_jp, 6 readings,
    // no kanji (D62, D138).
    expect(sessionKeys(KANJI, words, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...kanjiKeys(0, 30),
      ...wordKeys(21, 27),
      ...Array.from({ length: 7 }, (_, index) => `word:${index + 1}:fr_jp`),
      ...readingKeys(11, 16),
    ])
    expect(sessionSize(KANJI, words, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 50,
      available: 30 + 20 + 10 + 10 + 10,
    })
  })
})

describe('sessionSize', () => {
  const dueCards = (count: number) =>
    Array.from({ length: count }, (_, index) => dueCard(index, YESTERDAY))

  it('counts the new kanji and words of the day when nothing was answered yet', () => {
    expect(sessionSize(KANJI, WORDS, [], DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 30,
      available: 30,
    })
  })

  it('counts the due reviews with the new items when all fit in the session', () => {
    expect(sessionSize(KANJI, WORDS, dueCards(15), DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 45,
      available: 45,
    })
  })

  it('counts all the due reviews and the new items on offer when the cap cuts', () => {
    // 60 due, 20 new kanji and 10 new words: 50 questions out of 90.
    expect(sessionSize(KANJI, WORDS, dueCards(60), DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 50,
      available: 90,
    })
  })

  it('counts the new items left out when the cap cuts only them', () => {
    // 40 due, 20 new kanji and 10 new words: 50 questions out of 70.
    expect(sessionSize(KANJI, WORDS, dueCards(40), DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 50,
      available: 70,
    })
    // 50 due fill the session: every new item is left out.
    expect(sessionSize(KANJI, WORDS, dueCards(50), DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 50,
      available: 80,
    })
  })

  it('counts the new words among the unlocked ones, within what is left of the quota', () => {
    const answeredToday = [
      wordCard(1, { reps: 1, lastReview: new Date(2026, 10, 29, 9, 0) }),
      wordCard(2, { reps: 1, lastReview: new Date(2026, 10, 29, 9, 0) }),
    ]
    const words = [
      ...wordList(5),
      ...wordList(10, [character(79)]).map((word) => ({ ...word, rank: word.rank + 5 })),
    ]

    // 3 kana words left to learn; 8 of the 10 new words allowed today.
    expect(sessionSize(KANJI, words, answeredToday, DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 23,
      available: 23,
    })
  })

  it('is zero when nothing is due and the daily quotas are used up', () => {
    const answeredToday = Array.from({ length: 20 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )

    expect(sessionSize(KANJI, [], answeredToday, DEFAULT_SETTINGS, 0, NOW)).toEqual({
      questions: 0,
      available: 0,
    })
  })

  it('always counts as many questions as the session composes, out of all on offer', () => {
    for (const count of [0, 20, 35, 43, 49, 50, 51, 70]) {
      const cards = dueCards(count)

      // The new kanji are those of the 80 without a card, at most 20; the 10 kana words are new.
      expect(sessionSize(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual({
        questions: composeSession(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW).length,
        available: count + Math.min(20, KANJI.length - count) + 10,
      })
    }
  })
})

describe('mostFailedItems', () => {
  function failedKeys(cards: readonly Card[], max = 50, now = NOW): string[] {
    return mostFailedItems(KANJI, WORDS, cards, max, now).map((item) => item.cardKey)
  }

  it('keeps the items forgotten at least once, highest lapse rate first', () => {
    // By lapse count, word 1 would come first.
    const cards = [
      kanjiCard(0, { lapses: 1, reps: 2 }),
      kanjiCard(1),
      wordCard(1, { lapses: 3, reps: 10 }),
      kanjiCard(2, { lapses: 2, reps: 3 }),
    ]

    expect(failedKeys(cards)).toEqual([...kanjiKeys(2, 3), ...kanjiKeys(0, 1), 'word:1:jp_fr'])
  })

  it('gives each item its kind, its lapses, its reviews, its lapse rate rounded down and its status', () => {
    const cards = [
      kanjiCard(0, { lapses: 2, reps: 3, lastRating: 'Again' }),
      wordCard(2, { lapses: 1, reps: 3 }),
    ]

    expect(mostFailedItems(KANJI, WORDS, cards, 50, NOW)).toEqual([
      {
        kind: 'kanji',
        cardKey: kanjiKeys(0, 1)[0],
        kanji: KANJI[0],
        lapses: 2,
        reviews: 3,
        lapseRate: 66,
        status: 'seen',
      },
      {
        kind: 'word',
        facet: 'jp_fr',
        cardKey: 'word:2:jp_fr',
        word: WORDS[1],
        lapses: 1,
        reviews: 3,
        lapseRate: 33,
        status: 'inProgress',
      },
    ])
  })

  it('counts at least as many reviews as lapses: no division by zero, never over 100 %', () => {
    // A restored backup only checks reps >= 0.
    const cards = [
      kanjiCard(0, { lapses: 2, reps: 0 }),
      kanjiCard(1, { lapses: 3, reps: 1 }),
      kanjiCard(2, { lapses: 3, reps: 4 }),
    ]

    expect(
      mostFailedItems(KANJI, WORDS, cards, 50, NOW).map(
        ({ cardKey, lapses, reviews, lapseRate }) => ({
          cardKey,
          lapses,
          reviews,
          lapseRate,
        }),
      ),
    ).toEqual([
      { cardKey: kanjiKeys(1, 2)[0], lapses: 3, reviews: 3, lapseRate: 100 },
      { cardKey: kanjiKeys(0, 1)[0], lapses: 2, reviews: 2, lapseRate: 100 },
      { cardKey: kanjiKeys(2, 3)[0], lapses: 3, reviews: 4, lapseRate: 75 },
    ])
  })

  it('breaks a tie of lapse rate by lapse count, most first', () => {
    const cards = [kanjiCard(0, { lapses: 1, reps: 2 }), kanjiCard(1, { lapses: 2, reps: 4 })]

    expect(failedKeys(cards)).toEqual([...kanjiKeys(1, 2), ...kanjiKeys(0, 1)])
  })

  it('compares the rate shown, rounded down: 1 / 3 and 33 / 100 tie at 33 %', () => {
    const cards = [kanjiCard(0, { lapses: 1, reps: 3 }), kanjiCard(1, { lapses: 33, reps: 100 })]

    expect(failedKeys(cards)).toEqual([...kanjiKeys(1, 2), ...kanjiKeys(0, 1)])
  })

  it('breaks other ties by due date, earliest first, then kanji before words in learning order', () => {
    const early = new Date(2026, 10, 25, 9, 0)
    const cards = [
      wordCard(2, { lapses: 1 }),
      kanjiCard(5, { lapses: 1 }),
      wordCard(1, { lapses: 1 }),
      kanjiCard(3, { lapses: 1 }),
      kanjiCard(7, { lapses: 1, due: early }),
    ]

    expect(failedKeys(cards)).toEqual([
      ...kanjiKeys(7, 8),
      ...kanjiKeys(3, 4),
      ...kanjiKeys(5, 6),
      'word:1:jp_fr',
      'word:2:jp_fr',
    ])
  })

  it('takes the cards due later too, and no item without a card', () => {
    const cards = [
      kanjiCard(0, { lapses: 1, due: new Date(2027, 0, 15) }),
      kanjiCard(1, { lapses: 1, due: YESTERDAY }),
    ]

    expect(failedKeys(cards)).toEqual([...kanjiKeys(1, 2), ...kanjiKeys(0, 1)])
  })

  it('stops at the maximum session size', () => {
    const cards = Array.from({ length: 12 }, (_, index) =>
      kanjiCard(index, { lapses: 12 - index, reps: 13 }),
    )

    expect(failedKeys(cards, 10)).toEqual(kanjiKeys(0, 10))
  })

  it('hides a card passed on the current study day until the next one, keeps a failed one', () => {
    const cards = [
      kanjiCard(0, { lapses: 1, lastReview: NOW, lastRating: 'Good' }),
      kanjiCard(1, { lapses: 1, lastReview: NOW, lastRating: 'Hard' }),
      kanjiCard(2, { lapses: 2, reps: 3, lastReview: NOW, lastRating: 'Again' }),
      // Before the 4 am switch: the previous study day.
      kanjiCard(3, { lapses: 1, lastReview: new Date(2026, 10, 29, 3, 0) }),
      // Its jp_fr card passed today: no facet of word 1 either (D116).
      frJpCard(1, { lapses: 3, reps: 4 }),
      wordCard(1, { lapses: 1, lastReview: NOW }),
    ]

    expect(failedKeys(cards)).toEqual([...kanjiKeys(2, 4)])
    expect(failedKeys(cards, 50, new Date(2026, 10, 30, 20, 0))).toEqual([
      'word:1:fr_jp',
      ...kanjiKeys(2, 3),
      ...kanjiKeys(0, 2),
      ...kanjiKeys(3, 4),
    ])
  })

  it('keeps one facet per word, the one with the highest lapse rate', () => {
    // By lapse count, the jp_fr card of word 1 would be kept.
    const cards = [
      frJpCard(1, { lapses: 2, reps: 4 }),
      wordCard(1, { lapses: 3, reps: 10 }),
      frJpCard(2, { lapses: 3, reps: 4 }),
      wordCard(2, { lapses: 1, reps: 4 }),
      frJpCard(3),
      wordCard(3, { lapses: 1 }),
    ]

    expect(failedKeys(cards)).toEqual(['word:2:fr_jp', 'word:1:fr_jp', 'word:3:jp_fr'])
  })

  it('keeps the facet with the most lapses on a tie of rate, then the one reviewed least recently, the fr_jp card on a full tie', () => {
    const cards = [
      frJpCard(1, { lapses: 2, reps: 4, lastReview: new Date(2026, 10, 25, 9, 0) }),
      wordCard(1, { lapses: 2, reps: 4, lastReview: new Date(2026, 10, 20, 9, 0) }),
      frJpCard(2, { lapses: 1 }),
      wordCard(2, { lapses: 1 }),
      frJpCard(3, { lapses: 1, lastReview: new Date(2026, 10, 20, 9, 0) }),
      wordCard(3, { lapses: 2, reps: 4 }),
    ]

    expect(failedKeys(cards)).toEqual(['word:1:jp_fr', 'word:3:jp_fr', 'word:2:fr_jp'])
  })

  it('leaves out a facet on the study day the other facet of the word was reviewed', () => {
    // Word 1: the jp_fr card, failed today, is kept over the fr_jp card despite a higher rate.
    const cards = [
      frJpCard(1, { lapses: 3, reps: 4 }),
      wordCard(1, { lapses: 1, lastReview: NOW, lastRating: 'Again' }),
      frJpCard(2, { lapses: 2, reps: 4 }),
      wordCard(2, { lastReview: NOW, lastRating: 'Again' }),
    ]

    expect(failedKeys(cards)).toEqual(['word:1:jp_fr'])
    expect(failedKeys(cards, 50, new Date(2026, 10, 30, 20, 0))).toEqual([
      'word:1:fr_jp',
      'word:2:fr_jp',
    ])
  })

  it('keeps one facet per word of three, the highest rate first, then fr_jp, reading, jp_fr on a tie', () => {
    const words = wordList(2, [character(0)])
    const cards = [
      wordCard(1, { lapses: 2, reps: 4 }),
      frJpCard(1, { lapses: 1, reps: 4 }),
      readingCard(1, { lapses: 3, reps: 4 }),
      wordCard(2, { lapses: 2, reps: 4 }),
      frJpCard(2, { lapses: 1, reps: 4 }),
      readingCard(2, { lapses: 2, reps: 4 }),
    ]

    expect(mostFailedItems([], words, cards, 50, NOW).map((item) => item.cardKey)).toEqual([
      'word:1:reading',
      'word:2:reading',
    ])
  })

  it('ignores the cards of items missing from the reference', () => {
    expect(
      failedKeys([
        wordCard(999, { lapses: 1 }),
        frJpCard(999, { lapses: 1 }),
        // Word 1 is written in kana: no reading facet.
        readingCard(1, { lapses: 1 }),
      ]),
    ).toEqual([])
  })
})

describe('resumedItems', () => {
  const multipleChoice = (answer: string) => ({ choices: [answer, 'b', 'c', 'd'], answer })

  it('turns the stored questions back into items, in their order, with their choices', () => {
    const questions = [
      { cardKey: 'word:2:jp_fr', multipleChoice: multipleChoice('deux') },
      { cardKey: `kanji:${character(1)}:meaning`, multipleChoice: multipleChoice('un') },
      { cardKey: 'word:3:fr_jp', multipleChoice: multipleChoice('三') },
    ]

    expect(resumedItems(questions, KANJI, WORDS)).toEqual([
      {
        kind: 'word',
        facet: 'jp_fr',
        cardKey: 'word:2:jp_fr',
        word: WORDS[1],
        multipleChoice: multipleChoice('deux'),
      },
      {
        kind: 'kanji',
        cardKey: `kanji:${character(1)}:meaning`,
        kanji: KANJI[1],
        multipleChoice: multipleChoice('un'),
      },
      {
        kind: 'word',
        facet: 'fr_jp',
        cardKey: 'word:3:fr_jp',
        word: WORDS[2],
        multipleChoice: multipleChoice('三'),
      },
    ])
  })

  it('turns a stored reading question back into its item', () => {
    const words = wordList(1, [character(0)])
    const questions = [{ cardKey: 'word:1:reading', multipleChoice: multipleChoice('よみ') }]

    expect(resumedItems(questions, KANJI, words)).toEqual([
      {
        kind: 'word',
        facet: 'reading',
        cardKey: 'word:1:reading',
        word: words[0],
        multipleChoice: multipleChoice('よみ'),
      },
    ])
  })

  it('refuses the reading question of a word without reading facet', () => {
    const questions = [{ cardKey: 'word:1:reading', multipleChoice: multipleChoice('よみ') }]

    expect(() => resumedItems(questions, KANJI, WORDS)).toThrow(
      'No kanji or word for card word:1:reading',
    )
  })

  it('refuses a card key of no kanji or word of the reference', () => {
    const questions = [{ cardKey: 'word:999:jp_fr', multipleChoice: multipleChoice('?') }]

    expect(() => resumedItems(questions, KANJI, WORDS)).toThrow(
      'No kanji or word for card word:999:jp_fr',
    )
  })
})

describe('studyListItems', () => {
  const entry = (cardKey: string, addedAt: Date) => ({ cardKey, addedAt })

  it('turns the entries into items, the most recently added first', () => {
    const entries = [
      entry('word:2:jp_fr', new Date(2026, 10, 27)),
      entry(`kanji:${character(1)}:meaning`, new Date(2026, 10, 29)),
      entry('word:3:fr_jp', new Date(2026, 10, 28)),
    ]

    expect(studyListItems(entries, KANJI, WORDS)).toEqual([
      { kind: 'kanji', cardKey: `kanji:${character(1)}:meaning`, kanji: KANJI[1] },
      { kind: 'word', facet: 'fr_jp', cardKey: 'word:3:fr_jp', word: WORDS[2] },
      { kind: 'word', facet: 'jp_fr', cardKey: 'word:2:jp_fr', word: WORDS[1] },
    ])
  })

  it('does not reorder the entries it is given', () => {
    const entries = [
      entry('word:1:jp_fr', new Date(2026, 10, 27)),
      entry('word:2:jp_fr', new Date(2026, 10, 28)),
    ]

    studyListItems(entries, KANJI, WORDS)

    expect(entries.map(({ cardKey }) => cardKey)).toEqual(['word:1:jp_fr', 'word:2:jp_fr'])
  })

  it('ignores a card key of no kanji or word of the reference', () => {
    const entries = [
      entry('word:999:jp_fr', new Date(2026, 10, 29)),
      entry('word:1:jp_fr', new Date(2026, 10, 28)),
    ]

    expect(studyListItems(entries, KANJI, WORDS).map(({ cardKey }) => cardKey)).toEqual([
      'word:1:jp_fr',
    ])
  })
})

describe('itemsByCardKey', () => {
  it('indexes every kanji and word facet by its card key', () => {
    const words = wordList(1, [character(0)])
    const items = itemsByCardKey(KANJI, words)

    expect(items.get(`kanji:${character(0)}:meaning`)).toMatchObject({ kind: 'kanji' })
    expect(items.get('word:1:jp_fr')).toMatchObject({ kind: 'word', facet: 'jp_fr' })
    expect(items.get('word:1:fr_jp')).toMatchObject({ kind: 'word', facet: 'fr_jp' })
    expect(items.get('word:1:reading')).toMatchObject({ kind: 'word', facet: 'reading' })
    expect(items.get('word:999:jp_fr')).toBeUndefined()
  })
})

describe('newItemsToday', () => {
  const LIMITED = { ...DEFAULT_SETTINGS, maxSessionQuestions: 200, dailyMaxReviews: 100 }
  const dueKanji = (count: number) =>
    Array.from({ length: count }, (_, index) => dueCard(index, YESTERDAY))
  const dueWords = (count: number) =>
    Array.from({ length: count }, (_, index) => wordCard(index + 1, { due: YESTERDAY }))
  const newKeys = (...args: Parameters<typeof newItemsToday>) =>
    newItemsToday(...args).map((item) => item.cardKey)

  it('offers what is left of each daily quota, never cut by the maximum session size', () => {
    const settings = { ...DEFAULT_SETTINGS, maxSessionQuestions: 10 }

    expect(newKeys(KANJI, WORDS, [], settings, 0, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(0, 20),
    ])
  })

  it('leaves out the new items first answered today', () => {
    const cards = Array.from({ length: 5 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )

    expect(newKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(5, 20),
    ])
  })

  it('is empty when the due reviews fill the room left today', () => {
    expect(newKeys(KANJI, WORDS, [...dueKanji(70), ...dueWords(30)], LIMITED, 0, NOW)).toEqual([])
  })

  it('shares the room the due reviews leave like the session', () => {
    const cards = [...dueKanji(70), ...dueWords(20)]

    // 90 due, limit 100: 10 places for 10 new kanji and 10 new words, all to the words (D138).
    expect(newKeys(KANJI, WORDS, cards, LIMITED, 0, NOW)).toEqual(wordKeys(21, 30))
  })

  it('counts the answers already given today against the limit', () => {
    const settings = { ...LIMITED, dailyNewKanji: 10 }

    expect(newKeys(KANJI, WORDS, [], settings, 85, NOW)).toEqual([
      ...wordKeys(1, 10),
      ...kanjiKeys(0, 5),
    ])
    expect(newKeys(KANJI, WORDS, [], settings, 120, NOW)).toEqual([])
  })

  it('orders the kinds words, fr_jp, readings then kanji, one new facet per word', () => {
    const known = { stability: 7 }
    const cards = [kanjiCard(0, known), wordCard(1, known), wordCard(2, known), wordCard(3)]
    const settings = { ...DEFAULT_SETTINGS, dailyNewFrJp: 1 }

    // Word 1 gets its new fr_jp item, not its reading; word 2, out of the fr_jp quota, its reading.
    expect(newKeys(KANJI, wordList(4, [character(0)]), cards, settings, 0, NOW)).toEqual([
      'word:4:jp_fr',
      'word:1:fr_jp',
      'word:2:reading',
      'word:3:reading',
      ...kanjiKeys(1, 21),
    ])
  })

  it('offers again the next study day the new items left unanswered, as new', () => {
    const tomorrow = new Date(2026, 10, 30, 20, 0)
    const cards = [kanjiCard(0, { due: new Date(2026, 11, 5, 20, 0) })]
    const offered = [...wordKeys(1, 10), ...kanjiKeys(1, 21)]

    expect(newKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, NOW)).toEqual(offered)
    // No session on 2026-11-29: the same items, still without card, open the next study day.
    expect(newKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, tomorrow)).toEqual(offered)
    expect(sessionKeys(KANJI, WORDS, cards, DEFAULT_SETTINGS, 0, tomorrow)).toEqual(offered)
  })

  it('offers the new items of the session when the session size does not cut', () => {
    for (const count of [0, 20, 60, 80]) {
      const cards = dueKanji(count)
      const carded = new Set(cards.map((entry) => entry.cardKey))
      const sessionNewKeys = sessionKeys(KANJI, WORDS, cards, LIMITED, 10, NOW).filter(
        (key) => !carded.has(key),
      )

      expect(newKeys(KANJI, WORDS, cards, LIMITED, 10, NOW)).toEqual(sessionNewKeys)
    }
  })
})

describe('shuffle', () => {
  it('draws each position from the random source', () => {
    // Fisher-Yates from the end: a zero draw swaps each position with the first one.
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a'])
  })

  it('keeps the order when each draw picks the current position', () => {
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0.999)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('returns a new array and leaves the input untouched', () => {
    const items = ['a', 'b', 'c']

    expect(shuffle(items, () => 0)).not.toBe(items)
    expect(items).toEqual(['a', 'b', 'c'])
  })
})
