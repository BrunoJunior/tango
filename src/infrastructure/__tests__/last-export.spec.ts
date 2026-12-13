import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadLastExport, saveLastExport } from '../last-export.ts'

// Vitest runs in node: no localStorage, so each test stubs one.
function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('last export', () => {
  it('is null when nothing is stored', () => {
    stubStorage()
    expect(loadLastExport()).toBeNull()
  })

  it('is null when the stored value is unreadable', () => {
    stubStorage({ 'tango.lastExport': 'garbage' })
    expect(loadLastExport()).toBeNull()
  })

  it('round-trips a saved date', () => {
    stubStorage()
    const at = new Date(2026, 11, 13, 10)
    saveLastExport(at)
    expect(loadLastExport()).toEqual(at)
  })

  it('throws when storage is blocked, for the home screen to catch', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(() => loadLastExport()).toThrow('blocked')
  })
})
