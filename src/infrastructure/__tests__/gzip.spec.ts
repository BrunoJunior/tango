import { describe, expect, it } from 'vitest'
import { BACKUP_MAX_BYTES } from '../../domain/backup/backup.ts'
import { CorruptGzipError, DecompressedTooLargeError, gzip, readMaybeGzippedText } from '../gzip.ts'

const TEXT = '{"version":9,"note":"日本語"}'

describe('gzip', () => {
  it('compresses to a gzip file that reads back as the same text', async () => {
    const compressed = await gzip(TEXT)
    expect(compressed.type).toBe('application/gzip')
    expect([...new Uint8Array(await compressed.slice(0, 2).arrayBuffer())]).toEqual([0x1f, 0x8b])
    expect(await readMaybeGzippedText(compressed, BACKUP_MAX_BYTES)).toBe(TEXT)
  })

  it('reads a plain text file as it is', async () => {
    expect(await readMaybeGzippedText(new Blob([TEXT]), BACKUP_MAX_BYTES)).toBe(TEXT)
  })

  it('refuses a gzip file whose content exceeds the limit', async () => {
    const bomb = await gzip('0'.repeat(BACKUP_MAX_BYTES + 1))
    // A few kilobytes on disk: only the decompressed size can catch it.
    expect(bomb.size).toBeLessThan(100_000)
    await expect(readMaybeGzippedText(bomb, BACKUP_MAX_BYTES)).rejects.toThrow(
      DecompressedTooLargeError,
    )
  })

  it('reads a gzip file whose content is exactly the limit', async () => {
    const text = await readMaybeGzippedText(await gzip('0'.repeat(1000)), 1000)
    expect(text).toHaveLength(1000)
  })

  it('rejects a corrupt gzip file', async () => {
    const corrupt = new Blob([new Uint8Array([0x1f, 0x8b, 1, 2, 3, 4])])
    await expect(readMaybeGzippedText(corrupt, BACKUP_MAX_BYTES)).rejects.toThrow(CorruptGzipError)
  })
})
