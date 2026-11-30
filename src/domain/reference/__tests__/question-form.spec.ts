import { describe, expect, it } from 'vitest'
import { questionForm } from '../question-form.ts'
import { buildWords, KANA_USUAL_REMARK, type WordRow } from '../word.ts'

const JOYO = new Set(['方', '見'])

function row(
  rank: number,
  kanjiForm: string | null,
  reading: string,
  remark: string | null = null,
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

function formOf(rank: number, rows: readonly WordRow[]) {
  const word = buildWords(rows, JOYO, []).find((candidate) => candidate.rank === rank)
  if (!word) throw new Error(`no word ${rank}`)
  return questionForm(word)
}

describe('questionForm', () => {
  it('shows the kanji form alone, without furigana', () => {
    expect(formOf(1, [row(1, '見る', 'みる')])).toEqual({
      segments: [{ text: '見る' }],
      reading: null,
    })
  })

  it('adds the reading of a homograph, which is ambiguous without it', () => {
    const rows = [row(1, '方', 'ほう'), row(2, '方', 'かた')]

    expect(formOf(2, rows)).toEqual({ segments: [{ text: '方' }], reading: 'かた' })
  })

  it('shows the kana of a word usually written in kana', () => {
    expect(formOf(1, [row(1, '為る', 'する', KANA_USUAL_REMARK)])).toEqual({
      segments: [{ text: 'する' }],
      reading: null,
    })
  })

  it('shows the kana of a kana word even when its kanji form is a homograph', () => {
    const rows = [row(1, '事', 'こと', KANA_USUAL_REMARK), row(2, '事', 'じ')]

    expect(formOf(1, rows)).toEqual({ segments: [{ text: 'こと' }], reading: null })
  })

  it('shows the reading of a word without kanji form', () => {
    expect(formOf(1, [row(1, null, 'は')])).toEqual({ segments: [{ text: 'は' }], reading: null })
  })

  it('shows the furigana of a word written in non-jōyō kanji, which is never taught', () => {
    expect(formOf(1, [row(1, '嘘', 'うそ')])).toEqual({
      segments: [{ text: '嘘', reading: 'うそ' }],
      reading: null,
    })
  })
})
