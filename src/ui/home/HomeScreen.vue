<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  loadHomeCounts,
  resumeSession,
  SessionInProgressError,
  settleLatestSession,
  startSession,
  type ResumableSession,
  type HomeCounts,
  type Session,
} from '../../application/session.ts'
import {
  loadAverageScore,
  loadLatestScores,
  type AverageScore,
  type FinishedSession,
} from '../../application/stats.ts'
import { loadBackupReminder, type BackupReminder } from '../../application/backup.ts'
import AppButton from '../shared/AppButton.vue'
import AverageScoreTile from '../shared/AverageScoreTile.vue'
import BackupReminderTile from './BackupReminderTile.vue'
import CountsTile from './CountsTile.vue'
import LastScoreTile from '../shared/LastScoreTile.vue'
import ReviewTile from './ReviewTile.vue'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/**
 * The interrupted session the home screen offers to resume instead of starting one, read each time
 * home shows; undefined until read, so that Réviser is never tapped while one is resumable (D79).
 */
const resumable = ref<ResumableSession | null | undefined>(undefined)

/**
 * Size of the session Réviser would start, its questions by kind, the new items of the day and
 * the personal list, counted when home shows; null until counted, or on failure (D87, D128, D131).
 */
const size = ref<HomeCounts | null>(null)

/** The reminder to export a backup; null when not due, unread, or on failure (D137). */
const reminder = ref<BackupReminder | null>(null)

/** The last finished sessions, oldest first; null until read, or when the read fails (D109). */
const scores = ref<readonly FinishedSession[] | null>(null)
/** Average of the finished sessions; null until read, without one, or on failure (D111). */
const average = ref<AverageScore | null>(null)

let refreshes = 0
let scoreRefreshes = 0

/**
 * Reads the session to resume, then the size of the session to start and the new items of the day,
 * and shows them at once: no button until the first read, and a refresh never hides it (D87). The
 * new items are counted even with a session to resume (D128). Never blocks the home screen: on
 * failure, no resume is offered, and the last count stays; without one, Réviser shows no size and
 * no new items tile.
 */
async function refreshHome(): Promise<void> {
  // A later refresh read more recent data: this one's result is dropped.
  const refresh = ++refreshes
  const now = new Date()
  const latest = await logged(settleLatestSession(now))
  // Once settled, which may have scored the latest session; beside the count, never delaying it.
  void refreshScores()
  const [counted, backupDue] = await Promise.all([
    logged(loadHomeCounts(now)),
    // Unreadable (blocked storage): no reminder, which could never be cleared (D137).
    logged(loadBackupReminder(now)),
  ])
  if (refresh !== refreshes) return
  resumable.value = latest
  reminder.value = backupDue
  // A failed refresh keeps the last count: the tile stays and the button does not jump.
  size.value = counted ?? size.value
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
    // Nothing left (answered in another tab): counted again, so the tile does not stay stale.
    if (started.items.length === 0) return refreshHome()
    openSession(started, 0)
  })
}

async function resume(): Promise<void> {
  // Same as start: a refresh in flight must not overwrite what resume finds.
  refreshes++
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
  <!-- Its tiles show once read: the heading the focus lands on, and the tab title, is there at once (D145). -->
  <h2 class="sr-only">Accueil</h2>
  <!-- Before Réviser: set with its count, so that it never pushes Réviser down (D128). -->
  <CountsTile
    v-if="size && resumable !== undefined"
    title="Nouvelles cartes du jour"
    heading-id="new-items"
    route="newItems"
    empty-text="Pas de nouveauté aujourd’hui, reviens demain !"
    :counts="size.newToday"
  />
  <AppButton v-if="resumable" type="button" variant="primary" :disabled="busy" @click="resume">
    Reprendre la session ({{ resumable.position + 1 }} / {{ resumable.questions.length }})
  </AppButton>
  <ReviewTile v-else-if="resumable === null" :counts="size" :busy="busy" @start="start" />
  <!-- Right below Réviser, set with its count like the new items tile (D131). -->
  <CountsTile
    v-if="size && resumable !== undefined"
    title="Ma liste"
    heading-id="study-list"
    route="studyList"
    empty-text="Aucun élément dans ta liste"
    :counts="size.studyList"
  />
  <!-- After Ma liste: Réviser stays in place; set with the counts, it pushes nothing (D137). -->
  <BackupReminderTile v-if="reminder && resumable !== undefined" :reminder="reminder" />
  <!-- Below Réviser: read apart, shown first, they would push it down (D109, D128). -->
  <LastScoreTile v-if="scores && resumable !== undefined" :scores="scores" />
  <AverageScoreTile v-if="average && resumable !== undefined" :average="average" />
</template>
