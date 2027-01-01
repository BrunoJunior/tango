import { computed, ref } from 'vue'
import {
  answerQuestion,
  finishSession,
  practiceScore,
  typedAnswerMatches,
  type Claim,
  type SelfAssessment,
  type Session,
} from '../../application/session.ts'
import { goHome } from '../router.ts'

// Module-level state: one session at a time (D79), shared by the screens and the app shell (D83).
const session = ref<Session | null>(null)
const index = ref(0)
/** Null while the question is asked; the first choice once the correction is shown. */
const claim = ref<Claim | null>(null)
/** The choice picked after "Pas sûr", once saved; null otherwise. */
const chosen = ref<string | null>(null)
/** True once "Je sais" found the typed answer right: saved as L+, no self-assessment (D100). */
const matched = ref(false)
const typedAnswer = ref('')
/** Score out of 20, set once the last answer of the session is saved. */
const score = ref<number | null>(null)
const busy = ref(false)
/** Shown by the app shell instead of the screen (D43). */
const error = ref<string | null>(null)
/** The answers of a practice, kept in memory only for its score (D150). */
let practiceAnswers: SelfAssessment[] = []
/** Set once the session is left: a double tap would go back twice, out of the app. */
let leaving = false

const current = computed(() => session.value?.items[index.value])
/** What the session screen shows; null without a session. */
const screen = computed(() => {
  if (session.value === null) return null
  if (current.value === undefined) return 'end'
  if (claim.value === null) return 'question'
  return claim.value === 'unsure' && chosen.value === null ? 'choices' : 'correction'
})

function showSession(shown: Session, position: number): void {
  session.value = shown
  index.value = position
  score.value = null
  practiceAnswers = []
  leaving = false
  showQuestion()
}

function closeSession(): void {
  session.value = null
}

/**
 * Goes back to home, the history entry behind the session (D82): a push would leave the session
 * behind home, where Android back would reach it. A session started from Stats opened directly
 * has no home behind it: home replaces it (D97).
 */
function leaveSession(): void {
  if (leaving) return
  leaving = true
  goHome()
}

async function onClaim(choice: Claim): Promise<void> {
  // "Je ne sais pas" already settles the answer path: save it before showing the correction.
  if (choice === 'dontKnow' && !(await save({ claim: 'dontKnow' }))) return
  if (choice === 'know' && current.value && typedAnswerMatches(current.value, typedAnswer.value)) {
    if (!(await save({ claim: 'know', wasRight: true }))) return
    matched.value = true
  }
  claim.value = choice
}

async function onChoose(choice: string): Promise<void> {
  const wasRight = choice === current.value?.multipleChoice.answer
  if (await save({ claim: 'unsure', wasRight })) chosen.value = choice
}

async function onChecked(wasRight: boolean): Promise<void> {
  if (await save({ claim: 'know', wasRight })) next()
}

function next(): void {
  index.value += 1
  showQuestion()
}

function showQuestion(): void {
  claim.value = null
  chosen.value = null
  matched.value = false
  typedAnswer.value = ''
}

function save(assessment: SelfAssessment): Promise<boolean> {
  // A practice stores nothing: its score is computed in memory (D150).
  if (session.value?.practice) {
    practiceAnswers.push(assessment)
    if (practiceAnswers.length === session.value.items.length) {
      score.value = practiceScore(practiceAnswers)
    }
    return Promise.resolve(true)
  }
  return run("Impossible d'enregistrer la réponse.", async () => {
    if (!session.value || !current.value) throw new Error('No question to answer')
    // Read before the first await: Android back may close the session while the answer is saved.
    const { id, items } = session.value
    const isLast = index.value === items.length - 1
    const now = new Date()
    await answerQuestion(
      { sessionId: id, cardKey: current.value.cardKey, assessment, typedAnswer: typedAnswer.value },
      now,
    )
    // The session ends with its last answer, even if the app is closed on that correction (D75).
    if (isLast) score.value = await finishSession(id, now)
  })
}

/** Runs an action with buttons disabled; on failure, shows the message instead of the screen. */
async function run(failure: string, action: () => Promise<void>): Promise<boolean> {
  busy.value = true
  try {
    await action()
    return true
  } catch (cause) {
    console.error(cause)
    error.value = failure
    return false
  } finally {
    busy.value = false
  }
}

/** The session in progress and what the screens do with it. */
export function useSession() {
  return {
    session,
    index,
    claim,
    chosen,
    matched,
    typedAnswer,
    score,
    busy,
    error,
    current,
    screen,
    showSession,
    closeSession,
    leaveSession,
    onClaim,
    onChoose,
    onChecked,
    next,
    run,
  }
}
