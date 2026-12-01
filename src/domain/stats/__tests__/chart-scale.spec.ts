import { describe, expect, it } from 'vitest'
import { countChartMax, rateChartMax, referenceLines } from '../chart-scale.ts'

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

describe('rateChartMax', () => {
  it('rounds the largest rate up to a multiple of 20 %, so each quarter is a whole percentage', () => {
    expect(rateChartMax(2 / 3)).toBe(0.8)
    expect(rateChartMax(0.6)).toBe(0.6)
    expect(rateChartMax(3 / 5)).toBe(0.6)
    expect(rateChartMax(0.61)).toBe(0.8)
    expect(rateChartMax(1)).toBe(1)
  })

  it('is at least 20 %, even without any error', () => {
    expect(rateChartMax(0)).toBe(0.2)
    expect(rateChartMax(0.05)).toBe(0.2)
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
    expect(referenceLines(0.8, 'percent').map(({ text }) => text)).toEqual([
      '80 %',
      '60 %',
      '40 %',
      '20 %',
    ])
  })
})
