const ROLLOVER_HOUR = 4

/**
 * Local study day as `YYYY-MM-DD`. A late session (before 4 a.m.) counts for the previous day.
 */
export function studyDay(now: Date): string {
  const shifted = new Date(now)
  shifted.setHours(shifted.getHours() - ROLLOVER_HOUR)
  const month = String(shifted.getMonth() + 1).padStart(2, '0')
  const day = String(shifted.getDate()).padStart(2, '0')
  return `${shifted.getFullYear()}-${month}-${day}`
}
