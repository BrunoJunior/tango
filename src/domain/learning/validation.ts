// Helpers for the files that cross a boundary (legacy progress, backup): any deviation throws a
// French message naming the faulty entry.

/** Runs the check, prefixing any error message with the name of the entry being checked. */
export function withEntryName<T>(name: string, check: () => T): T {
  try {
    return check()
  } catch (error) {
    throw new Error(`${name} : ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    })
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
