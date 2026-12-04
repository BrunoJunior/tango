// The user settings (D46, D88, D102, D107, D117, D118, D127): daily quotas of new items, session
// size, daily review limit, target retention and colour theme.

/** The phone's light or dark theme, or one chosen over it (D107). */
export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  /** New kanji per study day (D15, D49); 0 pauses them. */
  readonly dailyNewKanji: number
  /** New words per study day (D64); 0 pauses them. */
  readonly dailyNewWords: number
  /** New fr_jp items per study day (D102); 0 pauses them. */
  readonly dailyNewFrJp: number
  /** New reading items per study day (D117); 0 pauses them. */
  readonly dailyNewReading: number
  readonly maxSessionQuestions: number
  /** Answers per study day in normal sessions, due reviews first (D127). */
  readonly dailyMaxReviews: number
  /** In percent: the share of due cards FSRS aims to have recalled (D89). */
  readonly targetRetention: number
  readonly theme: Theme
}

export const DEFAULT_SETTINGS: Settings = {
  dailyNewKanji: 20,
  dailyNewWords: 10,
  dailyNewFrJp: 10,
  // The words quota: a reading item comes with each new word (D117).
  dailyNewReading: 10,
  maxSessionQuestions: 50,
  dailyMaxReviews: 150,
  targetRetention: 90,
  theme: 'system',
}

/**
 * Label shown to the user and allowed whole numbers, bounds included, of each setting (D88). The
 * `context` a label needs out of its tile goes in the refusal message (D118).
 */
export const SETTING_BOUNDS: Readonly<
  Record<
    Exclude<keyof Settings, 'theme'>,
    {
      readonly label: string
      readonly context?: string
      readonly min: number
      readonly max: number
      readonly unit?: string
    }
  >
> = {
  dailyNewKanji: { label: 'Kanji', context: 'nouveautés par jour', min: 0, max: 100 },
  dailyNewWords: { label: 'Vocabulaire Jp - Fr', context: 'nouveautés par jour', min: 0, max: 100 },
  dailyNewFrJp: { label: 'Vocabulaire Fr - Jp', context: 'nouveautés par jour', min: 0, max: 100 },
  dailyNewReading: { label: 'Lectures', context: 'nouveautés par jour', min: 0, max: 100 },
  maxSessionQuestions: { label: 'Taille maximale de session', min: 10, max: 200 },
  dailyMaxReviews: { label: 'Révisions par jour', min: 100, max: 500 },
  targetRetention: { label: 'Rétention cible', min: 70, max: 97, unit: ' %' },
}

/**
 * The stored settings, or the defaults before the first save (D90); a setting added since the last
 * save gets its default (D104), except the reading quota, which starts at the stored words quota
 * (D117).
 */
export function withDefaults(stored: Partial<Settings> | undefined): Settings {
  const dailyNewReading = stored?.dailyNewWords ?? DEFAULT_SETTINGS.dailyNewReading
  return { ...DEFAULT_SETTINGS, dailyNewReading, ...stored }
}

/** Label shown to the user of each theme, in the order of the choice. */
export const THEME_LABELS: Readonly<Record<Theme, string>> = {
  system: 'Système',
  light: 'Clair',
  dark: 'Sombre',
}

/** A setting out of its bounds: `key` names it, the message explains it in French. */
export class InvalidSettingError extends Error {
  readonly key: keyof Settings

  constructor(key: keyof Settings, message: string) {
    super(message)
    this.key = key
  }
}

/**
 * The settings, each checked against its bounds; the first one out of them throws an
 * InvalidSettingError naming it. Values come from a form or a backup file: anything but a whole
 * number is refused, and anything but a theme for the theme.
 */
export function checkSettings(
  values: Readonly<Partial<Record<keyof Settings, unknown>>>,
): Settings {
  return {
    dailyNewKanji: inBounds(values, 'dailyNewKanji'),
    dailyNewWords: inBounds(values, 'dailyNewWords'),
    dailyNewFrJp: inBounds(values, 'dailyNewFrJp'),
    dailyNewReading: inBounds(values, 'dailyNewReading'),
    maxSessionQuestions: inBounds(values, 'maxSessionQuestions'),
    dailyMaxReviews: inBounds(values, 'dailyMaxReviews'),
    targetRetention: inBounds(values, 'targetRetention'),
    theme: theme(values.theme),
  }
}

function inBounds(
  values: Readonly<Partial<Record<keyof Settings, unknown>>>,
  key: keyof typeof SETTING_BOUNDS,
): number {
  const value = values[key]
  const { label, context, min, max, unit = '' } = SETTING_BOUNDS[key]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    const named = context === undefined ? label : `${label} (${context})`
    throw new InvalidSettingError(key, `${named} : nombre entier de ${min} à ${max}${unit} attendu`)
  }
  return value
}

function theme(value: unknown): Theme {
  const found = (Object.keys(THEME_LABELS) as Theme[]).find((candidate) => candidate === value)
  if (found === undefined) {
    throw new InvalidSettingError('theme', 'Thème : system, light ou dark attendu')
  }
  return found
}
