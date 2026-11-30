import { describe, expect, it } from 'vitest'
import { studyDay, studyDayEnd } from '../study-day.ts'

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

describe('studyDayEnd', () => {
  it('is the next morning at 4 a.m. during the day', () => {
    expect(studyDayEnd(new Date(2026, 10, 29, 14, 30))).toEqual(new Date(2026, 10, 30, 4, 0))
  })

  it('is the same morning at 4 a.m. before the rollover', () => {
    expect(studyDayEnd(new Date(2026, 10, 29, 3, 59))).toEqual(new Date(2026, 10, 29, 4, 0))
  })

  it('moves to the next morning at 4 a.m. sharp', () => {
    expect(studyDayEnd(new Date(2026, 10, 29, 4, 0))).toEqual(new Date(2026, 10, 30, 4, 0))
  })

  it('handles month and year boundaries', () => {
    expect(studyDayEnd(new Date(2026, 11, 31, 20, 0))).toEqual(new Date(2027, 0, 1, 4, 0))
  })

  it('stays at 4 a.m. wall-clock time when clocks spring forward', () => {
    // Paris, 2026-03-29: 02:00 CET becomes 03:00 CEST, so 4 a.m. is 02:00 UTC, not 03:00.
    expect(studyDayEnd(new Date(2026, 2, 28, 20, 0))).toEqual(new Date('2026-03-29T02:00:00Z'))
  })

  it('stays at 4 a.m. wall-clock time when clocks fall back', () => {
    // Paris, 2026-10-25: 03:00 CEST becomes 02:00 CET, so 4 a.m. is 03:00 UTC, not 02:00.
    expect(studyDayEnd(new Date(2026, 9, 24, 20, 0))).toEqual(new Date('2026-10-25T03:00:00Z'))
  })
})
