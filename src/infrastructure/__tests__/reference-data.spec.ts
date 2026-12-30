import { afterEach, describe, expect, it, vi } from 'vitest'

const VALID = {
  parts: [{ glyph: '言', meaning: 'parole' }],
  kanji: {
    character: ['言'],
    meanings: [['dire']],
    onReadings: [['ゲン', 'ゴン']],
    kunReadings: [[]],
    strokeCount: [7],
    jlpt: ['N4'],
    partIndexes: [[0]],
  },
}

describe('loadKanji', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  // A fresh module each time: the loaded data is kept at module level.
  async function freshLoadKanji() {
    return (await import('../reference-data.ts')).loadKanji
  }

  it('fetches and validates once, then gives the same data', async () => {
    const fetch = vi.fn(async () => Response.json(VALID))
    vi.stubGlobal('fetch', fetch)
    const loadKanji = await freshLoadKanji()

    const [first, second] = await Promise.all([loadKanji(), loadKanji()])

    expect(await loadKanji()).toBe(first)
    expect(second).toBe(first)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('tries again after a failed load', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json(VALID))
    vi.stubGlobal('fetch', fetch)
    const loadKanji = await freshLoadKanji()

    await expect(loadKanji()).rejects.toThrow('HTTP 503')
    expect(await loadKanji()).toHaveLength(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('loadWords', () => {
  const WORDS = {
    rows: {
      kanjiForm: ['言う'],
      reading: ['いう'],
      category: ['verbe (godan)'],
      translation: ['dire'],
      example: ['何と言いますか。'],
      exampleTranslation: ['Comment dit-on ?'],
      remark: [null],
    },
    particleNotes: [],
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  async function freshLoadWords() {
    return (await import('../reference-data.ts')).loadWords
  }

  it('builds the words with the jōyō kanji of the kanji file', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(url.includes('kanji') ? VALID : WORDS)),
    )
    const loadWords = await freshLoadWords()

    expect((await loadWords())[0]?.prerequisiteKanji).toEqual(['言'])
  })

  it('fails with the kanji file, then tries again', async () => {
    let kanjiDown = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (!url.includes('kanji')) return Response.json(WORDS)
        return kanjiDown ? new Response(null, { status: 503 }) : Response.json(VALID)
      }),
    )
    const loadWords = await freshLoadWords()

    await expect(loadWords()).rejects.toThrow('HTTP 503')
    kanjiDown = false
    expect(await loadWords()).toHaveLength(1)
  })
})
