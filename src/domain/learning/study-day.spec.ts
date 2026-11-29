import { describe, expect, it } from 'vitest'
import { studyDay } from './study-day'

describe('studyDay', () => {
  it('returns the local calendar date during the day', () => {
    expect(studyDay(new Date(2026, 10, 29, 14, 30))).toBe('2026-11-29')
  })

  it('still belongs to the previous day before the 4 a.m. rollover', () => {
    expect(studyDay(new Date(2026, 10, 29, 3, 59))).toBe('2026-11-28')
  })

  it('switches to the new day at 4 a.m. sharp', () => {
    expect(studyDay(new Date(2026, 10, 29, 4, 0))).toBe('2026-11-29')
  })

  it('handles month and year boundaries', () => {
    expect(studyDay(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31')
  })
})
