/** An imported file is not valid: its message, in French, names the faulty entry. */
export class InvalidFileError extends Error {}

/** Reads the JSON file and checks it in full; any deviation throws an InvalidFileError. */
export function parseImportedFile<T>(fileContent: string, parse: (data: unknown) => T): T {
  try {
    return parse(JSON.parse(fileContent))
  } catch (error) {
    // JSON.parse messages are in English and engine-specific.
    const reason = error instanceof SyntaxError ? 'JSON illisible' : (error as Error).message
    throw new InvalidFileError(reason, { cause: error })
  }
}
