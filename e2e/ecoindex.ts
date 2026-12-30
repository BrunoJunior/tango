// EcoIndex of a page, as the reference implementation computes it (cnumr/EcoIndex, ecoindex
// python package): each measure placed in its quantile table, weighted 3 (DOM), 2 (requests), 1 (size).
const DOM_QUANTILES = [
  0, 47, 75, 159, 233, 298, 358, 417, 476, 537, 603, 674, 753, 843, 949, 1076, 1237, 1459, 1801,
  2479, 594601,
]
const REQUEST_QUANTILES = [
  0, 2, 15, 25, 34, 42, 49, 56, 63, 70, 78, 86, 95, 105, 117, 130, 147, 170, 205, 281, 3920,
]
const SIZE_QUANTILES = [
  0, 1.37, 144.7, 319.53, 479.46, 631.97, 783.38, 937.91, 1098.62, 1265.47, 1448.32, 1648.27,
  1876.08, 2142.06, 2465.37, 2866.31, 3401.59, 4155.73, 5400.08, 8037.54, 223212.26,
]

/** Each grade needs a score strictly above its bound, best first, as the reference. */
const GRADES = [
  ['A', 80],
  ['B', 70],
  ['C', 55],
  ['D', 40],
  ['E', 25],
  ['F', 10],
] as const

function quantile(table: readonly number[], value: number): number {
  for (let index = 1; index < table.length; index++) {
    const upper = table[index] ?? Infinity
    const lower = table[index - 1] ?? 0
    if (value < upper) return index - 1 + (value - lower) / (upper - lower)
  }
  return table.length - 1
}

/**
 * Score out of 100, rounded, of a page of `dom` elements, `requests` requests and `sizeKo` Ko
 * (1 Ko = 1000 bytes) transferred.
 */
export function ecoIndex(dom: number, requests: number, sizeKo: number): number {
  const weighted =
    3 * quantile(DOM_QUANTILES, dom) +
    2 * quantile(REQUEST_QUANTILES, requests) +
    quantile(SIZE_QUANTILES, sizeKo)
  return Math.round(100 - (5 * weighted) / 6)
}

export function ecoIndexGrade(score: number): string {
  return GRADES.find(([, lower]) => score > lower)?.[0] ?? 'G'
}
