import { describe, expect, it } from 'vitest'
import { isBackupDue } from '../backup-reminder.ts'

const now = new Date(2026, 11, 13, 10, 0)

describe('isBackupDue', () => {
  it('is due when there was never an export', () => {
    expect(isBackupDue(null, now)).toBe(true)
  })

  it('is not due 6 study days after the export', () => {
    expect(isBackupDue(new Date(2026, 11, 7, 9, 0), now)).toBe(false)
  })

  it('is due 7 study days after the export, whatever the hour', () => {
    expect(isBackupDue(new Date(2026, 11, 6, 23, 0), now)).toBe(true)
    expect(isBackupDue(new Date(2026, 11, 6, 4, 0), new Date(2026, 11, 13, 4, 0))).toBe(true)
  })

  it('counts study days: an export before 4 a.m. belongs to the previous day', () => {
    // Late on the 6th's study day: 7 study days before the 13th.
    expect(isBackupDue(new Date(2026, 11, 7, 3, 0), now)).toBe(true)
    // At 3 a.m. on the 13th, still the 12th's study day: 6 days after the 6th.
    expect(isBackupDue(new Date(2026, 11, 6, 12, 0), new Date(2026, 11, 13, 3, 0))).toBe(false)
  })

  it('is not due on the study day of the export, even a little later', () => {
    expect(isBackupDue(new Date(2026, 11, 13, 9, 0), now)).toBe(false)
    expect(isBackupDue(new Date(2026, 11, 13, 11, 0), now)).toBe(false)
  })

  it('is due when the export is on a later study day: the clock went back', () => {
    expect(isBackupDue(new Date(2026, 11, 14, 10, 0), now)).toBe(true)
  })

  it('counts across a DST change', () => {
    expect(isBackupDue(new Date(2026, 2, 25, 10, 0), new Date(2026, 3, 1, 10, 0))).toBe(true)
    expect(isBackupDue(new Date(2026, 2, 26, 10, 0), new Date(2026, 3, 1, 10, 0))).toBe(false)
  })
})
