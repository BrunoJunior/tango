import { describe, expect, it } from 'vitest'
import {
  buildWords,
  hasReadingFacet,
  isParticle,
  type ParticleNote,
  type WordRow,
} from '../word.ts'

const JOYO = new Set(['人', '方', '見', '時', '為'])

function row(
  rank: number,
  kanjiForm: string | null,
  remark: string | null = null,
  reading = 'よみ',
): WordRow {
  return {
    rank,
    kanjiForm,
    reading,
    category: 'nom',
    translation: 'traduction',
    example: '例',
    exampleTranslation: 'exemple',
    remark,
  }
}

function onlyWord(wordRow: WordRow, particleNotes: readonly ParticleNote[] = []) {
  const [word] = buildWords([wordRow], JOYO, particleNotes)
  if (!word) throw new Error('no word built')
  return word
}

describe('buildWords', () => {
  it('keeps the source fields', () => {
    expect(onlyWord(row(7, '人'))).toMatchObject(row(7, '人'))
  })

  describe('kanaUsual', () => {
    it('is set when the remark is exactly "Écrit surtout en kana"', () => {
      expect(onlyWord(row(1, '為る', 'Écrit surtout en kana', 'する')).kanaUsual).toBe(true)
    })

    it.each(['écrit surtout en kana', 'Écrit surtout en kana ', 'Souvent écrit en kana'])(
      'is not set for the remark %j',
      (remark) => {
        expect(onlyWord(row(1, '人', remark)).kanaUsual).toBe(false)
      },
    )

    it('is not set without remark', () => {
      expect(onlyWord(row(1, '人')).kanaUsual).toBe(false)
    })
  })

  describe('prerequisiteKanji', () => {
    it('lists the jōyō kanji of the kanji form, once each, in order', () => {
      expect(onlyWord(row(1, '人見人')).prerequisiteKanji).toEqual(['人', '見'])
    })

    it('ignores kana', () => {
      expect(onlyWord(row(1, '見える', null, 'みえる')).prerequisiteKanji).toEqual(['見'])
    })

    it('ignores the repetition mark 々', () => {
      expect(onlyWord(row(1, '時々')).prerequisiteKanji).toEqual(['時'])
    })

    it('ignores non-jōyō kanji', () => {
      expect(onlyWord(row(1, '嘘')).prerequisiteKanji).toEqual([])
    })

    it('is empty without kanji form', () => {
      expect(onlyWord(row(1, null)).prerequisiteKanji).toEqual([])
    })

    it('is empty for a word usually written in kana', () => {
      expect(onlyWord(row(1, '方', 'Écrit surtout en kana')).prerequisiteKanji).toEqual([])
    })
  })

  describe('homograph', () => {
    it('is set on every word sharing its kanji form with another word', () => {
      const words = buildWords([row(1, '人'), row(2, '方'), row(3, '人')], JOYO, [])
      expect(words.map((word) => word.homograph)).toEqual([true, false, true])
    })

    it('is set across different readings, kana-usual words included', () => {
      const words = buildWords(
        [
          { ...row(1, '所', 'Écrit surtout en kana'), reading: 'ところ' },
          { ...row(2, '所'), reading: 'しょ' },
        ],
        JOYO,
        [],
      )
      expect(words.map((word) => word.homograph)).toEqual([true, true])
    })

    it('is never set on words without kanji form', () => {
      const words = buildWords([row(1, null), row(2, null)], JOYO, [])
      expect(words.map((word) => word.homograph)).toEqual([false, false])
    })
  })

  describe('furigana', () => {
    it('splits the kanji form along the reading', () => {
      expect(onlyWord(row(1, '見える', null, 'みえる')).furigana).toEqual([
        { text: '見', reading: 'み' },
        { text: 'える' },
      ])
    })

    it('is also computed for a word usually written in kana, shown by the correction', () => {
      expect(onlyWord(row(1, '為る', 'Écrit surtout en kana', 'する')).furigana).toEqual([
        { text: '為', reading: 'す' },
        { text: 'る' },
      ])
    })

    it('is null without kanji form', () => {
      expect(onlyWord(row(1, null)).furigana).toBeNull()
    })

    it('fails on a word it cannot split, naming its rank', () => {
      expect(() => buildWords([row(42, '見える', null, 'みる')], JOYO, [])).toThrow(
        'word 42: cannot split 見える / みる',
      )
    })
  })

  describe('nonJoyo', () => {
    it('is set when every kanji of the kanji form is outside the jōyō list', () => {
      expect(onlyWord(row(1, '喧嘩', null, 'けんか')).nonJoyo).toBe(true)
    })

    it('ignores kana', () => {
      expect(onlyWord(row(1, '嬉しい', null, 'うれしい')).nonJoyo).toBe(true)
    })

    it('is not set on a word with jōyō kanji, ignoring 々', () => {
      expect(onlyWord(row(1, '時々', null, 'ときどき')).nonJoyo).toBe(false)
    })

    it('is not set on a word usually written in kana: its question shows the kana', () => {
      expect(onlyWord(row(1, '貰う', 'Écrit surtout en kana', 'もらう')).nonJoyo).toBe(false)
    })

    it('is not set without kanji form', () => {
      expect(onlyWord(row(1, null)).nonJoyo).toBe(false)
    })

    it('fails on a word mixing jōyō and non-jōyō kanji, naming its rank', () => {
      expect(() => buildWords([row(42, '人嘘', null, 'ひとうそ')], JOYO, [])).toThrow(
        'word 42: mixes jōyō and non-jōyō kanji',
      )
    })

    it('accepts a word usually written in kana mixing jōyō and non-jōyō kanji', () => {
      expect(onlyWord(row(1, '人嘘', 'Écrit surtout en kana', 'ひとうそ')).nonJoyo).toBe(false)
    })
  })

  describe('particleNote', () => {
    const particle = { ...row(1, null, null, 'の'), category: 'particule' }
    const note: ParticleNote = {
      rank: 1,
      particle: 'の',
      role: 'relie deux noms',
      examples: [
        { japanese: '私の本', french: 'mon livre' },
        { japanese: '母の傘', french: 'le parapluie de ma mère' },
      ],
    }

    it('is the note of the particle with the same rank', () => {
      expect(onlyWord(particle, [note]).particleNote).toEqual(note)
    })

    it('is null for a word that is not a particle', () => {
      const words = buildWords([particle, row(2, '人')], JOYO, [note])
      expect(words.map((word) => word.particleNote)).toEqual([note, null])
    })

    it.each([
      ['a particle without note', [particle], [], 'no particle note for word 1'],
      [
        'a note for an unknown rank',
        [particle],
        [note, { ...note, rank: 3 }],
        'particle note 3: no such word',
      ],
      [
        'a note for a word that is not a particle',
        [particle, row(2, '人')],
        [note, { ...note, rank: 2, particle: 'よみ' }],
        'particle note 2: word 2 is not a particle',
      ],
      [
        'a note whose particle is not the reading of the word',
        [particle],
        [{ ...note, particle: 'に' }],
        'particle note 1: expected the particle の, got に',
      ],
      ['two notes for the same rank', [particle], [note, note], 'particle note 1: duplicate'],
    ])('rejects %s', (_, rows, notes, message) => {
      expect(() => buildWords(rows, JOYO, notes)).toThrow(message)
    })
  })
})

describe('isParticle', () => {
  it('is true only for the category "particule" exactly', () => {
    const categories = ['particule', 'Particule', 'particule finale', 'auxiliaire', 'nom']
    expect(categories.map((category) => isParticle({ ...row(1, null), category }))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ])
  })
})

describe('hasReadingFacet', () => {
  it('is true for a word written in jōyō kanji', () => {
    expect(hasReadingFacet(onlyWord(row(1, '見る', null, 'みる')))).toBe(true)
  })

  it.each([
    ['without kanji form', row(1, null, null, 'ここ')],
    [
      'usually written in kana, its question shows the kana',
      row(1, '為る', 'Écrit surtout en kana', 'する'),
    ],
    ['written in non-jōyō kanji, its question shows the furigana', row(1, '嘘', null, 'うそ')],
  ])('is false for a word %s', (_, wordRow) => {
    expect(hasReadingFacet(onlyWord(wordRow))).toBe(false)
  })
})
