<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  nextSessionSize,
  resumeSession,
  settleLatestSession,
  startSession,
  type ResumableSession,
  type Session,
  type SessionSize,
} from '../application/session.ts'
import { useSession } from './use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/**
 * Set when nothing is due and no new item is left today, as counted when home shows or found by
 * Réviser: no empty session starts (D51, D87).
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

/**
 * Never blocks the home screen: on failure, no resume is offered, or Réviser shows no size. No
 * button until both are read, so that the label does not change under the thumb (D87).
 */
async function refreshHome(): Promise<void> {
  resumable.value = undefined
  const now = new Date()
  let latest: ResumableSession | null = null
  try {
    latest = await settleLatestSession(now)
  } catch (cause) {
    console.error(cause)
  }
  if (!latest) await refreshSize(now)
  resumable.value = latest
}
// Home shows again each time it is routed to: after a session or another screen.
void refreshHome()

async function refreshSize(now: Date): Promise<void> {
  try {
    size.value = await nextSessionSize(now)
    nothingToReview.value = size.value.questions === 0
  } catch (cause) {
    console.error(cause)
  }
}

async function start(): Promise<void> {
  await run('Impossible de charger les kanji et les mots.', async () => {
    const started = await startSession(new Date())
    nothingToReview.value = started.items.length === 0
    if (nothingToReview.value) return
    openSession(started, 0)
  })
}

async function resume(): Promise<void> {
  nothingToReview.value = false
  await run('Impossible de reprendre la session.', async () => {
    // Read again: home may have stayed open past 4 a.m., or another tab may have answered (D79).
    const interrupted = await settleLatestSession(new Date())
    const resumed = interrupted && (await resumeSession(interrupted))
    // Gone, or abandoned as it could not be rebuilt: Réviser takes its place (D79).
    if (interrupted && resumed) return openSession(resumed, interrupted.position)
    await refreshSize(new Date())
    resumable.value = null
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
  <p v-if="nothingToReview" class="message" role="status">
    Rien à réviser : aucune révision due et plus de nouveauté pour aujourd’hui. Reviens demain !
  </p>
  <button v-if="resumable" type="button" class="primary" :disabled="busy" @click="resume">
    Reprendre la session ({{ resumable.position + 1 }} / {{ resumable.questions.length }})
  </button>
  <button
    v-else-if="resumable === null"
    type="button"
    class="primary"
    :disabled="busy"
    @click="start"
  >
    Réviser{{ sizeLabel }}
  </button>
</template>
