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
