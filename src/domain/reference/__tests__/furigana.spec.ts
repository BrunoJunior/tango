import { describe, expect, it } from 'vitest'
import { splitFurigana } from '../furigana.ts'

describe('splitFurigana', () => {
  it('puts the whole reading over a kanji-only word', () => {
    expect(splitFurigana('人', 'ひと')).toEqual([{ text: '人', reading: 'ひと' }])
  })

  it('puts the reading over the whole compound, without kanji-by-kanji alignment', () => {
    expect(splitFurigana('日本', 'にっぽん')).toEqual([{ text: '日本', reading: 'にっぽん' }])
  })

  it('strips the okurigana from the reading', () => {
    expect(splitFurigana('見える', 'みえる')).toEqual([
      { text: '見', reading: 'み' },
      { text: 'える' },
    ])
  })

  it('keeps a kana prefix without reading', () => {
    expect(splitFurigana('お前', 'おまえ')).toEqual([
      { text: 'お' },
      { text: '前', reading: 'まえ' },
    ])
  })

  it('gives each kanji run its own reading when kana separate them', () => {
    expect(splitFurigana('思い出す', 'おもいだす')).toEqual([
      { text: '思', reading: 'おも' },
      { text: 'い' },
      { text: '出', reading: 'だ' },
      { text: 'す' },
    ])
  })

  it('keeps the repetition mark 々 in the kanji run', () => {
    expect(splitFurigana('時々', 'ときどき')).toEqual([{ text: '時々', reading: 'ときどき' }])
  })

  it('reads ヶ as part of the kanji run', () => {
    expect(splitFurigana('ヶ月', 'かげつ')).toEqual([{ text: 'ヶ月', reading: 'かげつ' }])
  })

  it.each([
    ['kana that the reading does not contain', '見える', 'みる'],
    ['a kanji run left without reading', '見える', 'える'],
    ['a reading going on after the okurigana', '見る', 'みるか'],
  ])('fails on %s', (_case, kanjiForm, reading) => {
    expect(() => splitFurigana(kanjiForm, reading)).toThrow(
      `cannot split ${kanjiForm} / ${reading}`,
    )
  })

  it('fails when the reading can be split in several ways', () => {
    expect(() => splitFurigana('上の上', 'うえのうえのうえ')).toThrow(
      'ambiguous split of 上の上 / うえのうえのうえ',
    )
  })
})
