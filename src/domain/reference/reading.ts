/**
 * A KANJIDIC reading as shown in the correction (D74): the okurigana after the dot goes in
 * brackets (い.う: い（う）), and the dash of a prefix or suffix becomes a wave dash (-り: 〜り).
 */
export function formatReading(reading: string): string {
  return reading.replace(/\.([^-]+)/u, '（$1）').replaceAll('-', '〜')
}
