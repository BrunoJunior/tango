/** A gzip file's decompressed content is larger than allowed: a zip bomb or an abused file. */
export class DecompressedTooLargeError extends Error {}

/** The gzip data cannot be decompressed: corrupt or truncated. */
export class CorruptGzipError extends Error {}

/** The text, gzip compressed with the browser's native stream (no dependency). */
export function gzip(text: string): Promise<Blob> {
  const compressed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(compressed, { headers: { 'Content-Type': 'application/gzip' } }).blob()
}

/**
 * The file's text, decompressed first when it starts with the gzip magic bytes, whatever its name.
 * Throws a DecompressedTooLargeError as soon as the decompressed content exceeds `maxBytes`, before
 * holding it whole; a CorruptGzipError when the gzip data cannot be decompressed.
 */
export async function readMaybeGzippedText(file: Blob, maxBytes: number): Promise<string> {
  const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (magic[0] !== 0x1f || magic[1] !== 0x8b) return file.text()
  const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read().catch((error: unknown) => {
      throw new CorruptGzipError('unreadable gzip data', { cause: error })
    })
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new DecompressedTooLargeError(`decompressed content over ${maxBytes} bytes`)
    }
    chunks.push(value)
  }
  return new Blob(chunks).text()
}
