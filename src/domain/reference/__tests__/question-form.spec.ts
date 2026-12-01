import { describe, expect, it } from 'vitest'
import { frenchQuestion, questionForm, readingQuestion, writtenForm } from '../question-form.ts'
import { buildWords, KANA_USUAL_REMARK, type WordRow } from '../word.ts'

const JOYO = new Set(['方', '見', '子', '供', '児', '覧', '知', '有'])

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

function wordOf(rank: number, rows: readonly WordRow[]) {
  const words = buildWords(rows, JOYO, [])
  const word = words.find((candidate) => candidate.rank === rank)
  if (!word) throw new Error(`no word ${rank}`)
  return { word, words }
}

function formOf(rank: number, rows: readonly WordRow[]) {
  return questionForm(wordOf(rank, rows).word)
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

describe('writtenForm', () => {
  const writtenOf = (rank: number, rows: readonly WordRow[]) => writtenForm(wordOf(rank, rows).word)

  it('writes the kanji form alone, without furigana', () => {
    expect(writtenOf(1, [row(1, '見る', 'みる')])).toBe('見る')
  })

  it('adds the reading of a homograph in brackets, so that two homographs differ', () => {
    expect(writtenOf(2, [row(1, '方', 'ほう'), row(2, '方', 'かた')])).toBe('方（かた）')
  })

  it('writes the kana of a word usually written in kana, even a homograph', () => {
    const rows = [row(1, '事', 'こと', KANA_USUAL_REMARK), row(2, '事', 'じ')]

    expect(writtenOf(1, rows)).toBe('こと')
  })

  it('writes the reading of a word without kanji form', () => {
    expect(writtenOf(1, [row(1, null, 'は')])).toBe('は')
  })

  it('adds the reading of a word written in non-jōyō kanji, which is never taught', () => {
    expect(writtenOf(1, [row(1, '嘘', 'うそ')])).toBe('嘘（うそ）')
  })
})

describe('frenchQuestion', () => {
  function frenchRow(
    rank: number,
    kanjiForm: string,
    reading: string,
    translation: string,
    category = 'nom',
  ): WordRow {
    return { ...row(rank, kanjiForm, reading), translation, category }
  }

  function questionOf(rank: number, rows: readonly WordRow[]) {
    const { word, words } = wordOf(rank, rows)
    return frenchQuestion(word, words)
  }

  it('shows the whole translation and the category of the word', () => {
    expect(
      questionOf(1, [frenchRow(1, '見る', 'みる', 'voir, regarder', 'verbe (ichidan)')]),
    ).toEqual({ translation: 'voir, regarder', category: 'verbe (ichidan)', otherWords: [] })
  })

  it('leaves out the precisions written in Japanese, which would give the word away', () => {
    const rows = [
      frenchRow(1, 'ご覧', 'ごらん', 'regarde (voir ごらん)'),
      frenchRow(2, '知れる', 'しれる', 'être connu ; (かもしれない) peut-être'),
      frenchRow(3, '有る', 'ある', 'il y a, se trouver (choses)'),
    ]

    expect(questionOf(1, rows).translation).toBe('regarde')
    expect(questionOf(2, rows).translation).toBe('être connu ; peut-être')
    expect(questionOf(3, rows).translation).toBe('il y a, se trouver (choses)')
  })

  it('names the other words asked the same way, so that the question has one answer', () => {
    const rows = [
      frenchRow(1, '子', 'こ', 'enfant'),
      frenchRow(2, '子供', 'こども', 'enfant'),
      frenchRow(3, '児', 'じ', 'enfant', 'suffixe'),
      frenchRow(4, '方', 'かた', 'personne'),
      frenchRow(5, '方', 'ほう', 'personne (ご覧)'),
    ]

    expect(questionOf(1, rows).otherWords).toEqual(['子供'])
    expect(questionOf(2, rows).otherWords).toEqual(['子'])
    expect(questionOf(4, rows).otherWords).toEqual(['方（ほう）'])
  })
})

describe('readingQuestion', () => {
  it('shows the kanji form alone and the category, not the translation', () => {
    const { word } = wordOf(1, [row(1, '見る', 'みる')])

    expect(readingQuestion(word)).toEqual({ kanjiForm: '見る', category: 'nom', translation: null })
  })

  it('adds the translation of a homograph, so that one reading is expected', () => {
    const rows = [
      { ...row(1, '方', 'かた'), translation: 'manière ; personne (poli)' },
      { ...row(2, '方', 'ほう'), translation: 'côté, direction' },
    ]

    expect(readingQuestion(wordOf(1, rows).word)).toEqual({
      kanjiForm: '方',
      category: 'nom',
      translation: 'manière ; personne (poli)',
    })
  })

  it('leaves out the precisions of a translation written in Japanese, which would give it away', () => {
    const rows = [
      { ...row(1, '方', 'かた'), translation: 'manière (やり方)' },
      row(2, '方', 'ほう'),
    ]

    expect(readingQuestion(wordOf(1, rows).word).translation).toBe('manière')
  })

  it('refuses a word without kanji form, which has no reading to ask', () => {
    expect(() => readingQuestion(wordOf(1, [row(1, null, 'ここ')]).word)).toThrow()
  })
})
