// Reads the history of an item tracked on Claude.ai (`suivi_japonais.json`, regles.md §8).
import type { Rating } from '../card/review.ts'

/** Legacy quizzes in the order they were taken; 3b is an extra quiz played after 3. */
const LEGACY_QUIZZES = ['1', '2', '3', '3b', '4', '5'] as const

export type LegacyQuiz = (typeof LEGACY_QUIZZES)[number]

/** Rating of an item in one legacy quiz. */
export interface LegacyQuizResult {
  readonly quiz: LegacyQuiz
  readonly rating: Rating
}

const RECALL_CODES = ['L+', 'L-', 'L~', '?'] as const
const CHOICE_CODES = ['Q+', 'Q-', 'Q?'] as const
type LegacyCode = (typeof RECALL_CODES)[number] | (typeof CHOICE_CODES)[number]
const LEGACY_CODES: readonly string[] = [...RECALL_CODES, ...CHOICE_CODES]

// Quiz 1 to 3 times are not recorded: the morning, like quiz 4 (D53).
const QUIZ_DATES: Readonly<Record<LegacyQuiz, readonly [day: number, hour: number]>> = {
  '1': [25, 9],
  '2': [26, 9],
  '3': [27, 9],
  '3b': [27, 10],
  '4': [28, 9],
  '5': [28, 19],
}

// A quiz token starts with a digit: free text ("lecture", "sens ?", "(にち)") never does.
const QUIZ_TOKEN = /^(\d\w*):(\S+)$/

/** Local date and time a legacy quiz was taken, all in November 2026. */
export function legacyQuizDate(quiz: LegacyQuiz): Date {
  const [day, hour] = QUIZ_DATES[quiz]
  return new Date(2026, 10, day, hour)
}

/**
 * One result per quiz, in quiz order, from the `<quiz>:<code>` tokens; the free text around them
 * is ignored. Any unexpected quiz, code, combination or order throws.
 */
export function parseLegacyHistory(
  history: string,
): readonly [LegacyQuizResult, ...LegacyQuizResult[]] {
  const [first, ...rest] = groupByQuiz(quizTokens(history)).map(({ quiz, codes }) => ({
    quiz,
    rating: quizRating(quiz, codes),
  }))
  if (!first) throw new Error('aucun jeton <quiz>:<code>')
  return [first, ...rest]
}

/** Whether the history holds free text besides its `<quiz>:<code>` tokens. */
export function hasFreeText(history: string): boolean {
  return words(history).some((word) => !QUIZ_TOKEN.test(word))
}

function words(history: string): string[] {
  return history.split(/\s+/).filter((word) => word !== '')
}

function quizTokens(history: string): { quiz: LegacyQuiz; code: LegacyCode }[] {
  return words(history).flatMap((word) => {
    const match = QUIZ_TOKEN.exec(word)
    if (!match) return []
    const [, quiz = '', code = ''] = match
    if (!isLegacyQuiz(quiz)) throw new Error(`quiz inconnu « ${quiz} »`)
    if (!LEGACY_CODES.includes(code)) throw new Error(`code inconnu « ${code} »`)
    return [{ quiz, code: code as LegacyCode }]
  })
}

function isLegacyQuiz(quiz: string): quiz is LegacyQuiz {
  return (LEGACY_QUIZZES as readonly string[]).includes(quiz)
}

function groupByQuiz(
  tokens: readonly { quiz: LegacyQuiz; code: LegacyCode }[],
): { quiz: LegacyQuiz; codes: LegacyCode[] }[] {
  const groups: { quiz: LegacyQuiz; codes: LegacyCode[] }[] = []
  for (const { quiz, code } of tokens) {
    const last = groups.at(-1)
    if (last?.quiz === quiz) {
      last.codes.push(code)
      continue
    }
    if (last && LEGACY_QUIZZES.indexOf(quiz) < LEGACY_QUIZZES.indexOf(last.quiz)) {
      throw new Error(`quiz ${quiz} après le quiz ${last.quiz}`)
    }
    groups.push({ quiz, codes: [code] })
  }
  return groups
}

/**
 * Legacy code mapping (regles.md §8): the free recall code comes first, then the multiple choice
 * codes. A combination the mapping does not define throws.
 */
function quizRating(quiz: LegacyQuiz, codes: readonly LegacyCode[]): Rating {
  const [recall, ...choices] = codes
  if (isRecall(recall) && !choices.some(isRecall)) {
    if (recall === 'L-' || recall === '?') return 'Again'
    if (recall === 'L+' && choices.length === 0) return 'Good'
    if (recall === 'L~' && choices.some((code) => code === 'Q-' || code === 'Q?')) return 'Again'
    if (recall === 'L~' && choices.length === 1 && choices[0] === 'Q+') return 'Hard'
  }
  throw new Error(`quiz ${quiz} : combinaison de codes non prévue « ${codes.join(' ')} »`)
}

function isRecall(code: LegacyCode | undefined): boolean {
  return (RECALL_CODES as readonly (string | undefined)[]).includes(code)
}
