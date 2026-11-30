const ROLLOVER_HOUR = 4

/**
 * Local study day as `YYYY-MM-DD`. A late session (before 4 a.m.) counts for the previous day.
 */
export function studyDay(now: Date): string {
  const daysBack = now.getHours() < ROLLOVER_HOUR ? 1 : 0
  // Noon anchor: no DST transition happens at noon, so the date never shifts.
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack, 12)
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${date}`
}

/** End of the study day containing `now`, exclusive: the next 4 a.m. rollover, local time. */
export function studyDayEnd(now: Date): Date {
  const daysAhead = now.getHours() < ROLLOVER_HOUR ? 0 : 1
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, ROLLOVER_HOUR)
}
