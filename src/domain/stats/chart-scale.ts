/** A horizontal line of a bar chart: its height as a share of the chart, and its value (D112). */
export interface ReferenceLine {
  readonly share: number
  readonly text: string
}

/**
 * Top of a chart of counts: the largest count rounded up to a multiple of 4, so that each
 * quarter line is a whole number (D112); at least 4, the lines of a chart without any count.
 */
export function countChartMax(largest: number): number {
  return Math.max(4, Math.ceil(largest / 4) * 4)
}

/** Lines at the top and each quarter of a chart from 0 to `max`, from the top (D112). */
export function referenceLines(max: number, unit: 'count' | 'percent'): readonly ReferenceLine[] {
  return [1, 0.75, 0.5, 0.25].map((share) => ({
    share,
    text: unit === 'percent' ? `${Math.round(share * max * 100)} %` : String(share * max),
  }))
}
