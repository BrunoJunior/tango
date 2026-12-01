<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import {
  loadMostFailed,
  SessionInProgressError,
  settleLatestSession,
  startMostFailedSession,
  type MostFailedItem,
  type Status,
} from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemDetail from '../shared/ItemDetail.vue'
import { openSessionAboveHome } from '../router.ts'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/** In the order of the most failed session (D96); null until read. */
const items = ref<readonly MostFailedItem[] | null>(null)
const error = ref<string | null>(null)
/** A session can be resumed from home: no other starts (D79). */
const inProgress = ref(false)
/** Index of the card in view. */
const position = ref(0)
const cards = useTemplateRef<HTMLElement>('cards')

const STATUS_LABELS: Readonly<Record<Status, string>> = {
  new: 'nouveau',
  seen: 'vu',
  inProgress: 'en cours',
  known: 'connu',
  mastered: 'assimilé',
}

onMounted(async () => {
  try {
    const now = new Date()
    const [resumable, failed] = await Promise.all([settleLatestSession(now), loadMostFailed(now)])
    inProgress.value = resumable !== null
    items.value = failed
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les éléments les plus ratés.'
  }
})

// One card per snap point, each as wide as the strip (D98). Read once the scroll settles: midway,
// it would undo the position a second quick tap on a button builds on.
function onScrollEnd(): void {
  const strip = cards.value
  if (strip) position.value = Math.round(strip.scrollLeft / strip.clientWidth)
}

function show(index: number): void {
  // Set at once: a second tap during the smooth scroll moves one card further.
  position.value = index
  const strip = cards.value
  strip?.scrollTo({ left: index * strip.clientWidth, behavior: 'smooth' })
}

async function start(): Promise<void> {
  await run('Impossible de lancer la session.', async () => {
    let started
    try {
      started = await startMostFailedSession(new Date())
    } catch (cause) {
      // Started elsewhere meanwhile (another tab): it must be resumed first (D79).
      if (!(cause instanceof SessionInProgressError)) throw cause
      inProgress.value = true
      return
    }
    // Nothing failed any more (answered in another tab): the screen says so.
    if (started.items.length === 0) {
      items.value = []
      return
    }
    // Left while the session loaded: opening it would put it above that screen (D82). It is
    // stored, so home offers to resume it (D79).
    if (router.currentRoute.value.name !== 'mostFailed') return
    showSession(started, 0)
    await openSessionAboveHome()
  })
}
</script>

<template>
  <HeaderScreen title="Les plus ratés">
    <template v-if="items && items.length > 0">
      <p v-if="inProgress" role="status">
        Une session est en cours : reprends-la depuis l’accueil.
      </p>
      <AppButton v-else type="button" variant="primary" :disabled="busy" @click="start">
        Réviser les plus ratés ({{ items.length }})
      </AppButton>
      <div class="flex items-center justify-between gap-3">
        <AppButton type="button" :disabled="position === 0" @click="show(position - 1)">
          Précédent
        </AppButton>
        <p aria-live="polite">{{ position + 1 }} / {{ items.length }}</p>
        <AppButton
          type="button"
          :disabled="position === items.length - 1"
          @click="show(position + 1)"
        >
          Suivant
        </AppButton>
      </div>
      <!-- Native scroll snap: swipe or arrow keys, one card at a time. Contained, so that the
           first or last card never turns a swipe into a browser back or forward. -->
      <div
        ref="cards"
        role="region"
        aria-label="Éléments, du plus oublié au moins oublié"
        tabindex="0"
        class="flex snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain"
        @scrollend="onScrollEnd"
      >
        <!-- The tile is the item itself: its ribbon sits in the tile's corner. -->
        <AppTile
          v-for="item in items"
          :key="item.cardKey"
          :as="ItemDetail"
          :item="item"
          heading="h3"
          class="w-full shrink-0 snap-start px-3 py-4"
        >
          <dt>Oublis</dt>
          <dd>{{ item.lapses }}</dd>
          <dt>Statut</dt>
          <dd>{{ STATUS_LABELS[item.status] }}</dd>
        </AppTile>
      </div>
    </template>
    <p v-else-if="items">Aucun élément oublié pour l’instant.</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
