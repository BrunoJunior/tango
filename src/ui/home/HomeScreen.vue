<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  nextSessionSize,
  resumeSession,
  SessionInProgressError,
  settleLatestSession,
  startSession,
  type ResumableSession,
  type Session,
  type SessionSize,
} from '../../application/session.ts'
import {
  loadAverageScore,
  loadLatestScores,
  type AverageScore,
  type FinishedSession,
} from '../../application/stats.ts'
import AppButton from '../shared/AppButton.vue'
import AverageScoreTile from '../shared/AverageScoreTile.vue'
import LastScoreTile from '../shared/LastScoreTile.vue'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/**
 * Set when nothing is due and no new item is left today, as counted when home shows or found by
 * Réviser: Réviser is disabled, no empty session starts (D51, D87).
 */
const nothingToReview = ref(false)
/**
 * The interrupted session the home screen offers to resume instead of starting one, read each time
 * home shows; undefined until read, so that Réviser is never tapped while one is resumable (D79).
 */
const resumable = ref<ResumableSession | null | undefined>(undefined)

/** Size of the session Réviser would start, counted when it shows; null until counted (D87). */
const size = ref<SessionSize | null>(null)
/** The total only when the cap leaves due reviews or new items out (D87). */
const sizeLabel = computed(() => {
  if (!size.value || nothingToReview.value) return ''
  const { questions, available } = size.value
  return questions < available ? ` (${questions} / ${available})` : ` (${questions})`
})

/** The last finished sessions, oldest first; null until read, or when the read fails (D109). */
const scores = ref<readonly FinishedSession[] | null>(null)
/** Average of the finished sessions; null until read, without one, or on failure (D111). */
const average = ref<AverageScore | null>(null)

let refreshes = 0
let scoreRefreshes = 0

/**
 * Reads the session to resume, then, if none, the size of the session to start, and shows both at
 * once: no button until the first read, and a refresh never hides it (D87). Never blocks the home
 * screen: on failure, no resume is offered, or Réviser shows no size.
 */
async function refreshHome(): Promise<void> {
  // A later refresh read more recent data: this one's result is dropped.
  const refresh = ++refreshes
  const now = new Date()
  const latest = await logged(settleLatestSession(now))
  // Once settled, which may have scored the latest session; beside the count, never delaying it.
  void refreshScores()
  const counted = latest ? null : await logged(nextSessionSize(now))
  if (refresh !== refreshes) return
  resumable.value = latest
  size.value = counted
  nothingToReview.value = counted?.questions === 0
}
// Home shows again each time it is routed to: after a session or another screen.
void refreshHome()

/** Shows the latest scores and their average; each none without any or on failure (D109, D111). */
async function refreshScores(): Promise<void> {
  // Its own count: a start or resume changes no score, so it drops none of them.
  const refresh = ++scoreRefreshes
  const [latest, averaged] = await Promise.all([
    logged(loadLatestScores()),
    logged(loadAverageScore(new Date())),
  ])
  if (refresh !== scoreRefreshes) return
  scores.value = latest
  average.value = averaged
}

async function logged<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read
  } catch (cause) {
    console.error(cause)
    return null
  }
}

/** Back to the foreground, maybe after 4 a.m. or another tab's answers: read again (D87). */
function onVisibilityChange(): void {
  if (document.visibilityState === 'visible' && !busy.value) void refreshHome()
}
onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange))

async function start(): Promise<void> {
  // A refresh in flight read before this start: its result must not overwrite what start finds.
  refreshes++
  await run('Impossible de charger les kanji et les mots.', async () => {
    let started
    try {
      started = await startSession(new Date())
    } catch (cause) {
      // Started elsewhere meanwhile (another tab): home offers to resume it instead (D79).
      if (!(cause instanceof SessionInProgressError)) throw cause
      return refreshHome()
    }
    nothingToReview.value = started.items.length === 0
    if (nothingToReview.value) return
    openSession(started, 0)
  })
}

async function resume(): Promise<void> {
  // Same as start: a refresh in flight must not overwrite what resume finds.
  refreshes++
  nothingToReview.value = false
  await run('Impossible de reprendre la session.', async () => {
    // Read again: home may have stayed open past 4 a.m., or another tab may have answered (D79).
    const interrupted = await settleLatestSession(new Date())
    const resumed = interrupted && (await resumeSession(interrupted))
    // Gone, or abandoned as it could not be rebuilt: Réviser takes its place (D79).
    if (interrupted && resumed) return openSession(resumed, interrupted.position)
    await refreshHome()
  })
}

/** A push: Android back on the session comes back here (D82). */
function openSession(shown: Session, position: number): void {
  // Home left while the session loaded: opening it there would put it behind that screen in the
  // history (D82). It is stored, so home offers to resume it (D79).
  if (router.currentRoute.value.name !== 'home') return
  showSession(shown, position)
  void router.push({ name: 'session' })
}
</script>

<template>
  <p v-if="nothingToReview" id="nothing-to-review" class="my-5 text-center text-xl" role="status">
    Rien à réviser : aucune révision due et plus de nouveauté pour aujourd’hui. Reviens demain !
  </p>
  <AppButton v-if="resumable" type="button" variant="primary" :disabled="busy" @click="resume">
    Reprendre la session ({{ resumable.position + 1 }} / {{ resumable.questions.length }})
  </AppButton>
  <AppButton
    v-else-if="resumable === null"
    type="button"
    variant="primary"
    :disabled="busy || nothingToReview"
    :aria-describedby="nothingToReview ? 'nothing-to-review' : undefined"
    @click="start"
  >
    Réviser{{ sizeLabel }}
  </AppButton>
  <!-- Below the button, never before it: shown first, the button would push it down (D109). -->
  <LastScoreTile v-if="scores && resumable !== undefined" :scores="scores" />
  <AverageScoreTile v-if="average && resumable !== undefined" :average="average" />
</template>
