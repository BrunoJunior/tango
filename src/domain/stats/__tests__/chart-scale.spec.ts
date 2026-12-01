import { describe, expect, it } from 'vitest'
import { countChartMax, referenceLines } from '../chart-scale.ts'

describe('countChartMax', () => {
  it('rounds the largest count up to a multiple of 4, so each quarter is a whole number', () => {
    expect(countChartMax(51)).toBe(52)
    expect(countChartMax(52)).toBe(52)
    expect(countChartMax(5)).toBe(8)
  })

  it('is at least 4, even without any count', () => {
    expect(countChartMax(1)).toBe(4)
    expect(countChartMax(0)).toBe(4)
  })
})

describe('referenceLines', () => {
  it('gives the lines from the top, at each quarter of the chart, with their value', () => {
    expect(referenceLines(20, 'count')).toEqual([
      { share: 1, text: '20' },
      { share: 0.75, text: '15' },
      { share: 0.5, text: '10' },
      { share: 0.25, text: '5' },
    ])
  })

  it('writes a rate as a percentage', () => {
    expect(referenceLines(1, 'percent').map(({ text }) => text)).toEqual([
      '100 %',
      '75 %',
      '50 %',
      '25 %',
    ])
  })
})
