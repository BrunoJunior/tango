// The user settings (D46, D88, D102, D107): daily quotas of new items, session size, target
// retention and colour theme.

/** The phone's light or dark theme, or one chosen over it (D107). */
export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  /** New kanji per study day (D15, D49); 0 pauses them. */
  readonly dailyNewKanji: number
  /** New words per study day (D64); 0 pauses them. */
  readonly dailyNewWords: number
  /** New fr_jp items per study day (D102); 0 pauses them. */
  readonly dailyNewFrJp: number
  readonly maxSessionQuestions: number
  /** In percent: the share of due cards FSRS aims to have recalled (D89). */
  readonly targetRetention: number
  readonly theme: Theme
}

export const DEFAULT_SETTINGS: Settings = {
  dailyNewKanji: 20,
  dailyNewWords: 10,
  dailyNewFrJp: 10,
  maxSessionQuestions: 50,
  targetRetention: 90,
  theme: 'system',
}

/** Label shown to the user and allowed whole numbers, bounds included, of each setting (D88). */
export const SETTING_BOUNDS: Readonly<
  Record<
    Exclude<keyof Settings, 'theme'>,
    { readonly label: string; readonly min: number; readonly max: number; readonly unit?: string }
  >
> = {
  dailyNewKanji: { label: 'Nouveaux kanji par jour', min: 0, max: 100 },
  dailyNewWords: { label: 'Nouveaux mots par jour', min: 0, max: 100 },
  dailyNewFrJp: { label: 'Nouveaux mots français → japonais par jour', min: 0, max: 100 },
  maxSessionQuestions: { label: 'Taille maximale de session', min: 10, max: 200 },
  targetRetention: { label: 'Rétention cible', min: 70, max: 97, unit: ' %' },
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
    maxSessionQuestions: inBounds(values, 'maxSessionQuestions'),
    targetRetention: inBounds(values, 'targetRetention'),
    theme: theme(values.theme),
  }
}

function inBounds(
  values: Readonly<Partial<Record<keyof Settings, unknown>>>,
  key: keyof typeof SETTING_BOUNDS,
): number {
  const value = values[key]
  const { label, min, max, unit = '' } = SETTING_BOUNDS[key]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new InvalidSettingError(key, `${label} : nombre entier de ${min} à ${max}${unit} attendu`)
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
