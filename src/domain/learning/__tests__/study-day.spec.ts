import { describe, expect, it } from 'vitest'
import { studyDay } from '../study-day.ts'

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

  it('counts wall-clock hours, not elapsed time, on DST day', () => {
    // 2026-03-29 04:30 in Paris is only 3 hours after midnight (clocks jump 02:00 to 03:00).
    expect(studyDay(new Date(2026, 2, 29, 4, 30))).toBe('2026-03-29')
  })
})
