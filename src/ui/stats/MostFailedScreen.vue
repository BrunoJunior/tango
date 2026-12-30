<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  loadMostFailed,
  SessionInProgressError,
  settleLatestSession,
  startMostFailedSession,
  type MostFailedItem,
} from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemDetail from '../shared/ItemDetail.vue'
import SheetStrip from '../shared/SheetStrip.vue'
import { STATUS_LABELS } from '../shared/status-labels.ts'
import { openAboveHome } from '../router.ts'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/** In the order of the most failed session (D96); null until read. */
const items = ref<readonly MostFailedItem[] | null>(null)
const error = ref<string | null>(null)
/** A session can be resumed from home: no other starts (D79). */
const inProgress = ref(false)
const IN_PROGRESS = 'Une session est en cours : reprends-la depuis l’accueil.'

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

/** « 50 % (2 / 4) », like the daily error rate (D123). */
function lapseRateText({ lapseRate, lapses, reviews }: MostFailedItem): string {
  return `${lapseRate}\u00a0% (${lapses} / ${reviews})`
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
    await openAboveHome('session')
  })
}
</script>

<template>
  <HeaderScreen title="Les plus ratés">
    <template v-if="items && items.length > 0">
      <p role="status" class="empty:sr-only">{{ inProgress ? IN_PROGRESS : '' }}</p>
      <AppButton v-if="!inProgress" type="button" variant="primary" :disabled="busy" @click="start">
        Réviser les plus ratés ({{ items.length }})
      </AppButton>
      <SheetStrip v-slot="{ item }" :items="items" label="Éléments, du plus oublié au moins oublié">
        <!-- The tile is the item itself: its ribbon sits in the tile's corner. -->
        <AppTile :as="ItemDetail" :item="item" heading="h3" class="px-3 py-4">
          <dt>Taux d’oubli</dt>
          <dd>{{ lapseRateText(item) }}</dd>
          <dt>Statut</dt>
          <dd>{{ STATUS_LABELS[item.status] }}</dd>
        </AppTile>
      </SheetStrip>
    </template>
    <p v-else-if="items">Aucun élément à revoir pour l’instant.</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
