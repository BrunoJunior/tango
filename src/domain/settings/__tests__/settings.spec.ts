import { describe, expect, it } from 'vitest'
import { checkSettings, DEFAULT_SETTINGS, InvalidSettingError, withDefaults } from '../settings.ts'

describe('DEFAULT_SETTINGS', () => {
  it('keeps the values used before the settings screen (D46)', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      dailyNewKanji: 20,
      dailyNewWords: 10,
      dailyNewFrJp: 10,
      dailyNewReading: 10,
      maxSessionQuestions: 50,
      dailyMaxReviews: 150,
      targetRetention: 90,
      theme: 'system',
    })
  })

  it('starts the reading quota at the words quota (D117)', () => {
    expect(DEFAULT_SETTINGS.dailyNewReading).toBe(DEFAULT_SETTINGS.dailyNewWords)
  })
})

describe('withDefaults', () => {
  it('gives the defaults before the first save (D90)', () => {
    expect(withDefaults(undefined)).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps every stored setting', () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      dailyNewWords: 4,
      dailyNewReading: 7,
      theme: 'dark' as const,
    }

    expect(withDefaults(stored)).toEqual(stored)
  })

  it('gives a setting added since the last save its default (D104)', () => {
    const { theme, ...stored } = { ...DEFAULT_SETTINGS, dailyNewKanji: 3 }

    expect(withDefaults(stored)).toEqual({ ...stored, theme })
  })

  it('starts the reading quota stored before it at the stored words quota (D117)', () => {
    const { dailyNewReading, ...stored } = { ...DEFAULT_SETTINGS, dailyNewWords: 4 }

    // The default is 10: the stored words quota, 4, wins.
    expect(dailyNewReading).toBe(10)
    expect(withDefaults(stored)).toEqual({ ...stored, dailyNewReading: 4 })
  })
})

describe('checkSettings', () => {
  it('accepts every setting at its bounds', () => {
    const lowest = {
      dailyNewKanji: 0,
      dailyNewWords: 0,
      dailyNewFrJp: 0,
      dailyNewReading: 0,
      maxSessionQuestions: 10,
      dailyMaxReviews: 100,
      targetRetention: 70,
      theme: 'system',
    }
    const highest = {
      dailyNewKanji: 100,
      dailyNewWords: 100,
      dailyNewFrJp: 100,
      dailyNewReading: 100,
      maxSessionQuestions: 200,
      dailyMaxReviews: 500,
      targetRetention: 97,
      theme: 'dark',
    }

    expect(checkSettings(lowest)).toEqual(lowest)
    expect(checkSettings(highest)).toEqual(highest)
  })

  it.each(['system', 'light', 'dark'])('accepts the %s theme', (theme) => {
    expect(checkSettings({ ...DEFAULT_SETTINGS, theme })).toEqual({ ...DEFAULT_SETTINGS, theme })
  })

  it('keeps only the settings', () => {
    expect(checkSettings({ ...DEFAULT_SETTINGS, language: 'fr' } as object)).toEqual(
      DEFAULT_SETTINGS,
    )
  })

  it.each([
    [{ dailyNewKanji: -1 }, 'Kanji (nouveautés par jour) : nombre entier de 0 à 100 attendu'],
    [{ dailyNewKanji: 101 }, 'Kanji (nouveautés par jour) : nombre entier de 0 à 100 attendu'],
    [
      { dailyNewWords: 2.5 },
      'Vocabulaire Jp - Fr (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    // An empty or unreadable number input gives back a string.
    [
      { dailyNewWords: '' },
      'Vocabulaire Jp - Fr (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    [
      { dailyNewFrJp: 101 },
      'Vocabulaire Fr - Jp (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    [
      { dailyNewFrJp: undefined },
      'Vocabulaire Fr - Jp (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    [{ dailyNewReading: -1 }, 'Lectures (nouveautés par jour) : nombre entier de 0 à 100 attendu'],
    [{ maxSessionQuestions: 9 }, 'Taille maximale de session : nombre entier de 10 à 200 attendu'],
    [
      { maxSessionQuestions: 201 },
      'Taille maximale de session : nombre entier de 10 à 200 attendu',
    ],
    [{ dailyMaxReviews: 99 }, 'Révisions par jour : nombre entier de 100 à 500 attendu'],
    [{ dailyMaxReviews: 501 }, 'Révisions par jour : nombre entier de 100 à 500 attendu'],
    [{ dailyMaxReviews: undefined }, 'Révisions par jour : nombre entier de 100 à 500 attendu'],
    [{ targetRetention: 69 }, 'Rétention cible : nombre entier de 70 à 97 % attendu'],
    [{ targetRetention: 0.9 }, 'Rétention cible : nombre entier de 70 à 97 % attendu'],
    [{ targetRetention: undefined }, 'Rétention cible : nombre entier de 70 à 97 % attendu'],
    [{ targetRetention: NaN }, 'Rétention cible : nombre entier de 70 à 97 % attendu'],
    [{ theme: 'blue' }, 'Thème : system, light ou dark attendu'],
    [{ theme: undefined }, 'Thème : system, light ou dark attendu'],
  ])('refuses %o with a French message naming the setting', (value, message) => {
    expect(() => checkSettings({ ...DEFAULT_SETTINGS, ...value })).toThrow(message)
  })

  it('tells which setting it refuses, so that the screen can point at its field', () => {
    const values = { ...DEFAULT_SETTINGS, dailyNewWords: -1, targetRetention: 0 }

    expect(() => checkSettings(values)).toThrow(InvalidSettingError)
    expect(() => checkSettings(values)).toThrow(
      expect.objectContaining({ key: 'dailyNewWords' }) as Error,
    )
  })
})
