import { describe, expect, it } from 'vitest'
import { buildWords, type WordRow } from '../word.ts'

const JOYO = new Set(['人', '方', '見', '時'])

function row(rank: number, kanjiForm: string | null, remark: string | null = null): WordRow {
  return {
    rank,
    kanjiForm,
    reading: 'よみ',
    category: 'nom',
    translation: 'traduction',
    example: '例',
    exampleTranslation: 'exemple',
    remark,
  }
}

function onlyWord(wordRow: WordRow) {
  const [word] = buildWords([wordRow], JOYO)
  if (!word) throw new Error('no word built')
  return word
}

describe('buildWords', () => {
  it('keeps the source fields', () => {
    expect(onlyWord(row(7, '人'))).toMatchObject(row(7, '人'))
  })

  describe('kanaUsual', () => {
    it('is set when the remark is exactly "Écrit surtout en kana"', () => {
      expect(onlyWord(row(1, '為る', 'Écrit surtout en kana')).kanaUsual).toBe(true)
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
      expect(onlyWord(row(1, '見える')).prerequisiteKanji).toEqual(['見'])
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
      const words = buildWords([row(1, '人'), row(2, '方'), row(3, '人')], JOYO)
      expect(words.map((word) => word.homograph)).toEqual([true, false, true])
    })

    it('is set across different readings, kana-usual words included', () => {
      const words = buildWords(
        [
          { ...row(1, '所', 'Écrit surtout en kana'), reading: 'ところ' },
          { ...row(2, '所'), reading: 'しょ' },
        ],
        JOYO,
      )
      expect(words.map((word) => word.homograph)).toEqual([true, true])
    })

    it('is never set on words without kanji form', () => {
      const words = buildWords([row(1, null), row(2, null)], JOYO)
      expect(words.map((word) => word.homograph)).toEqual([false, false])
    })
  })
})
