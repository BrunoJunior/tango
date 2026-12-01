import { describe, expect, it } from 'vitest'
import { reviewCard, type Card } from '../../card/card.ts'
import { legacyQuizDate, type LegacyQuiz } from '../legacy-history.ts'
import { parseLegacyProgress, type LegacyReference } from '../legacy-progress.ts'
import type { Rating } from '../../card/review.ts'

const REFERENCE: LegacyReference = {
  kanji: ['言', '人', '日', '持'],
  words: [
    { rank: 1, kanjiForm: null, reading: 'の' },
    { rank: 25, kanjiForm: '言う', reading: 'いう' },
  ],
}

function legacyFile(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 5,
    maj: 'informative',
    legende: { L: 'informative' },
    kanji: {
      言: ['assimile', 5, 13, '1:L+ 5:L+'],
      持: ['vu', 4, 5, '3:L- 3:Q+ sens 3:Q? lecture 4:? 4:Q+'],
    },
    vocab: {
      '1': { m: 'の', jp_fr: ['connu', 2, 6, '2:L+'] },
      '25': { m: '言う', jp_fr: ['en_cours', 4, 6, '4:L~ 4:Q+'] },
    },
    notes: {
      'kanji:持': 'confondu avec 寺',
      'vocab:25': "'parler' accepté",
      fr_jp: 'ignored global note',
    },
    ...overrides,
  }
}

function replayed(
  cardKey: string,
  answers: readonly [LegacyQuiz, Rating][],
  targetRetention = 90,
): Card {
  return answers.reduce<Card | undefined>(
    (card, [quiz, rating]) =>
      reviewCard(card, { cardKey, answeredAt: legacyQuizDate(quiz), rating }, targetRetention),
    undefined,
  ) as Card
}

describe('parseLegacyProgress', () => {
  it('replays each kanji history into its meaning card, as the app would have', () => {
    const { kanjiCards } = parseLegacyProgress(legacyFile(), REFERENCE, 90)

    expect(kanjiCards).toEqual([
      replayed('kanji:言:meaning', [
        ['1', 'Good'],
        ['5', 'Good'],
      ]),
      replayed('kanji:持:meaning', [
        ['3', 'Again'],
        ['4', 'Again'],
      ]),
    ])
  })

  it('replays the histories with the given target retention', () => {
    const answers: [LegacyQuiz, Rating][] = [
      ['1', 'Good'],
      ['5', 'Good'],
    ]
    const { kanjiCards } = parseLegacyProgress(legacyFile(), REFERENCE, 80)

    expect(kanjiCards[0]).toEqual(replayed('kanji:言:meaning', answers, 80))
    expect(kanjiCards[0]).not.toEqual(replayed('kanji:言:meaning', answers, 90))
  })

  it('replays each word history into its jp_fr card', () => {
    const { wordCards } = parseLegacyProgress(legacyFile(), REFERENCE, 90)

    expect(wordCards).toEqual([
      replayed('word:1:jp_fr', [['2', 'Good']]),
      replayed('word:25:jp_fr', [['4', 'Hard']]),
    ])
  })

  it('accepts a word displayed by its reading', () => {
    const file = legacyFile({ vocab: { '25': { m: 'いう', jp_fr: ['vu', 1, 2, '1:?'] } } })

    expect(parseLegacyProgress(file, REFERENCE, 90).wordCards.map((card) => card.cardKey)).toEqual([
      'word:25:jp_fr',
    ])
  })

  it('turns the file notes and the histories with free text into card notes', () => {
    const { notes } = parseLegacyProgress(legacyFile(), REFERENCE, 90)

    expect(notes).toEqual([
      { cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' },
      { cardKey: 'word:25:jp_fr', text: "'parler' accepté" },
      {
        cardKey: 'kanji:持:meaning',
        text: 'Historique : 3:L- 3:Q+ sens 3:Q? lecture 4:? 4:Q+',
      },
    ])
  })

  it.each([
    ['a non-object file', null, 'le fichier doit contenir un objet JSON'],
    ['an array', [], 'le fichier doit contenir un objet JSON'],
    ['another version', legacyFile({ version: 4 }), 'version 5 attendue'],
    ['no kanji table', legacyFile({ kanji: undefined }), '« kanji » : objet attendu'],
    ['no vocab table', legacyFile({ vocab: [] }), '« vocab » : objet attendu'],
    ['no notes table', legacyFile({ notes: 'x' }), '« notes » : objet attendu'],
    ['nothing to import', legacyFile({ kanji: {}, vocab: {}, notes: {} }), 'aucun élément'],
    [
      'a kanji missing from the reference',
      legacyFile({ kanji: { 叩: ['vu', 1, 2, '1:?'] } }),
      'kanji « 叩 » : absent du référentiel',
    ],
    [
      'a kanji entry of the wrong shape',
      legacyFile({ kanji: { 言: ['vu', 1, '1:?'] } }),
      'kanji « 言 » : tableau [statut, dernier quiz, prochaine révision, historique] attendu',
    ],
    [
      'a history that is not a string',
      legacyFile({ kanji: { 言: ['vu', 1, 2, 3] } }),
      'kanji « 言 » : tableau [statut, dernier quiz, prochaine révision, historique] attendu',
    ],
    [
      'an invalid kanji history',
      legacyFile({ kanji: { 言: ['vu', 1, 2, '6:L+'] } }),
      'kanji « 言 » : quiz inconnu « 6 »',
    ],
    [
      'a word key that is not a rank',
      legacyFile({ vocab: { abc: { m: 'の', jp_fr: ['vu', 1, 2, '1:?'] } } }),
      'mot « abc » : rang attendu',
    ],
    [
      'a word rank missing from the reference',
      legacyFile({ vocab: { '3': { m: 'の', jp_fr: ['vu', 1, 2, '1:?'] } } }),
      'mot n° 3 : absent du référentiel',
    ],
    [
      'a word that does not match its rank',
      legacyFile({ vocab: { '1': { m: 'に', jp_fr: ['vu', 1, 2, '1:?'] } } }),
      'mot n° 1 : « に » ne correspond pas au mot de ce rang (« の »)',
    ],
    [
      'a null word for a word without kanji form',
      legacyFile({ vocab: { '1': { m: null, jp_fr: ['vu', 1, 2, '1:?'] } } }),
      'mot n° 1 : « null » ne correspond pas au mot de ce rang (« の »)',
    ],
    [
      'a word with a fr_jp history',
      legacyFile({
        vocab: { '1': { m: 'の', jp_fr: ['vu', 1, 2, '1:?'], fr_jp: ['vu', 1, 2, '1:?'] } },
      }),
      'mot n° 1 : clé inattendue « fr_jp »',
    ],
    [
      'a word with a reading history',
      legacyFile({
        vocab: { '1': { m: 'の', jp_fr: ['vu', 1, 2, '1:?'], reading: ['vu', 1, 2, '1:?'] } },
      }),
      'mot n° 1 : clé inattendue « reading »',
    ],
    [
      'a word without jp_fr history',
      legacyFile({ vocab: { '1': { m: 'の' } } }),
      'mot n° 1 : tableau [statut, dernier quiz, prochaine révision, historique] attendu',
    ],
    [
      'an invalid word history',
      legacyFile({ vocab: { '1': { m: 'の', jp_fr: ['vu', 1, 2, '1:L~'] } } }),
      'mot n° 1 : quiz 1 : combinaison de codes non prévue « L~ »',
    ],
    [
      'a note on a kanji absent from the file',
      legacyFile({ notes: { 'kanji:人': 'note' } }),
      'note « kanji:人 » : aucun élément correspondant dans le fichier',
    ],
    [
      'a note on a word absent from the file',
      legacyFile({ notes: { 'vocab:2': 'note' } }),
      'note « vocab:2 » : aucun élément correspondant dans le fichier',
    ],
    [
      'a note with an unknown key',
      legacyFile({ notes: { 'other:1': 'note' } }),
      'note « other:1 » : aucun élément correspondant dans le fichier',
    ],
    [
      'an empty note',
      legacyFile({ notes: { 'kanji:言': '' } }),
      'note « kanji:言 » : texte attendu',
    ],
  ])('rejects %s', (_case, file, message) => {
    expect(() => parseLegacyProgress(file, REFERENCE, 90)).toThrow(message)
  })
})
