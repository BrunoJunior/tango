/** A row of a completion grid: its first item, its top from the top of the grid, its height. */
export interface GridRow {
  readonly start: number
  readonly top: number
  readonly height: number
}

/** Narrowest square of the grids: the columns are `minmax(44px, 1fr)` (D133). */
const SQUARE_MIN = 44

/**
 * Items packed into rows as flex-wrap does: an item that would overflow the row starts the next
 * one; a row is as high as its highest item, rows `gap` apart.
 */
export function packRows(
  sizes: readonly { readonly width: number; readonly height: number }[],
  rowWidth: number,
  gap: number,
): GridRow[] {
  const rows: { start: number; top: number; height: number }[] = []
  let width = 0
  for (const [index, size] of sizes.entries()) {
    const row = rows.at(-1)
    if (row && width + gap + size.width <= rowWidth) {
      width += gap + size.width
      row.height = Math.max(row.height, size.height)
    } else {
      rows.push({ start: index, top: row ? row.top + row.height + gap : 0, height: size.height })
      width = size.width
    }
  }
  return rows
}

/** `count` squares as `repeat(auto-fill, minmax(44px, 1fr))` lays them out: square rows. */
export function squareRows(count: number, rowWidth: number, gap: number): GridRow[] {
  const columns = Math.max(1, Math.floor((rowWidth + gap) / (SQUARE_MIN + gap)))
  const side = (rowWidth - gap * (columns - 1)) / columns
  return Array.from({ length: Math.ceil(count / columns) }, (_, row) => ({
    start: row * columns,
    top: row * (side + gap),
    height: side,
  }))
}

/** The rows crossing the band from `from` to `to`, from the top of the grid; none: first > last. */
export function drawnRows(
  rows: readonly GridRow[],
  from: number,
  to: number,
): { first: number; last: number } {
  return {
    first: firstIndexOr(rows, (row) => row.top + row.height > from),
    last: firstIndexOr(rows, (row) => row.top >= to) - 1,
  }
}

/** The row holding the item at `index`. */
export function rowOf(rows: readonly GridRow[], index: number): number {
  return firstIndexOr(rows, (row) => row.start > index) - 1
}

/** The first row passing the test, or the row count. */
function firstIndexOr(rows: readonly GridRow[], test: (row: GridRow) => boolean): number {
  const found = rows.findIndex(test)
  return found === -1 ? rows.length : found
}
