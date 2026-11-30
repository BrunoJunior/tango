import { describe, expect, it } from 'vitest'
import { formatReading } from '../reading.ts'

describe('formatReading', () => {
  it.each([
    ['a plain kun reading', 'こと', 'こと'],
    ['an on reading', 'ゲン', 'ゲン'],
    ['the okurigana after the dot', 'い.う', 'い（う）'],
    ['a suffix', '-り', '〜り'],
    ['a suffix with okurigana', '-よ.い', '〜よ（い）'],
    ['a prefix', 'なに-', 'なに〜'],
    ['a prefix with okurigana', 'と.り-', 'と（り）〜'],
    ['an on reading used as a suffix', '-ノン', '〜ノン'],
  ])('shows %s: %s as %s', (_shape, reading, shown) => {
    expect(formatReading(reading)).toBe(shown)
  })
})
