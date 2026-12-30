import { describe, expect, it } from 'vitest'
import { drawnRows, packRows, rowOf, squareRows } from '../grid-rows.ts'

describe('packRows', () => {
  it('starts a new row when an item would overflow, as flex-wrap does', () => {
    const sizes = [
      { width: 40, height: 44 },
      { width: 50, height: 44 },
      { width: 30, height: 68 },
      { width: 100, height: 44 },
    ]
    // 40 + 4 + 50 = 94; + 4 + 30 = 128 > 100: the third item starts row 2, its height the row's.
    expect(packRows(sizes, 100, 4)).toEqual([
      { start: 0, top: 0, height: 44 },
      { start: 2, top: 48, height: 68 },
      { start: 3, top: 120, height: 44 },
    ])
  })

  it('fills a row exactly to its width', () => {
    expect(
      packRows(
        [
          { width: 48, height: 10 },
          { width: 48, height: 10 },
        ],
        100,
        4,
      ),
    ).toEqual([{ start: 0, top: 0, height: 10 }])
  })

  it('gives no row without items', () => {
    expect(packRows([], 100, 4)).toEqual([])
  })
})

describe('squareRows', () => {
  it('fits as many 44 px columns as the width allows, stretched to fill it', () => {
    // (326 + 4) / 48: 6 columns of (326 − 5 × 4) / 6 = 51 px.
    expect(squareRows(13, 326, 4)).toEqual([
      { start: 0, top: 0, height: 51 },
      { start: 6, top: 55, height: 51 },
      { start: 12, top: 110, height: 51 },
    ])
  })

  it('keeps one column when the width is under a square', () => {
    expect(squareRows(2, 30, 4)).toEqual([
      { start: 0, top: 0, height: 30 },
      { start: 1, top: 34, height: 30 },
    ])
  })
})

describe('drawnRows', () => {
  const rows = [
    { start: 0, top: 0, height: 44 },
    { start: 3, top: 48, height: 44 },
    { start: 6, top: 96, height: 44 },
    { start: 9, top: 144, height: 44 },
  ]

  it('keeps the rows crossing the band', () => {
    expect(drawnRows(rows, 50, 100)).toEqual({ first: 1, last: 2 })
    expect(drawnRows(rows, 44, 96)).toEqual({ first: 1, last: 1 })
  })

  it('keeps none when the band misses the grid', () => {
    expect(drawnRows(rows, 500, 900)).toEqual({ first: 4, last: 3 })
    expect(drawnRows(rows, -900, -500)).toEqual({ first: 0, last: -1 })
  })
})

describe('rowOf', () => {
  const rows = [
    { start: 0, top: 0, height: 44 },
    { start: 3, top: 48, height: 44 },
    { start: 6, top: 96, height: 44 },
  ]

  it('finds the row of an item', () => {
    expect(rowOf(rows, 0)).toBe(0)
    expect(rowOf(rows, 5)).toBe(1)
    expect(rowOf(rows, 8)).toBe(2)
  })

  it('gives the last row past the last item, and -1 without rows', () => {
    expect(rowOf(rows, 50)).toBe(2)
    expect(rowOf([], 0)).toBe(-1)
  })
})
