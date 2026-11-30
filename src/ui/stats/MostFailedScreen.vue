<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import {
  loadMostFailed,
  startMostFailedSession,
  type MostFailedItem,
  type Status,
} from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemDetail from '../shared/ItemDetail.vue'
import { openSessionAboveHome } from '../router.ts'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/** In the order of the most failed session (D96); null until read. */
const items = ref<readonly MostFailedItem[] | null>(null)
const error = ref<string | null>(null)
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
    items.value = await loadMostFailed()
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les éléments les plus ratés.'
  }
})

// One card per snap point, each as wide as the strip (D98).
function onScroll(): void {
  const strip = cards.value
  if (strip) position.value = Math.round(strip.scrollLeft / strip.clientWidth)
}

function show(index: number): void {
  const strip = cards.value
  strip?.scrollTo({ left: index * strip.clientWidth, behavior: 'smooth' })
}

async function start(): Promise<void> {
  await run('Impossible de lancer la session.', async () => {
    const started = await startMostFailedSession(new Date())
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
      <AppButton type="button" variant="primary" :disabled="busy" @click="start">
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
        @scroll="onScroll"
      >
        <ItemDetail
          v-for="item in items"
          :key="item.cardKey"
          :item="item"
          heading="h3"
          class="w-full shrink-0 snap-start rounded-lg border-2 border-border px-3 py-4"
        >
          <dt>Oublis</dt>
          <dd>{{ item.lapses }}</dd>
          <dt>Statut</dt>
          <dd>{{ STATUS_LABELS[item.status] }}</dd>
        </ItemDetail>
      </div>
    </template>
    <p v-else-if="items">Aucun élément oublié pour l’instant.</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
