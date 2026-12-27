<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  completionFacetName,
  completionText,
  loadFacetGrid,
  type CompletionFacet,
  type FacetGrid,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { STATUS_LABELS } from '../shared/status-labels.ts'
import { FACET_SQUARE_TONES } from '../shared/tones.ts'
import { returnedFrom, subScreenState } from '../router.ts'

/** Every item of a facet as a button opening its sheet, as the JLPT grid (D133, #167). */
const props = defineProps<{ facet: string }>()

const grid = ref<FacetGrid | null>(null)
const error = ref<string | null>(null)
const sheetState = subScreenState()

const knownFacet = computed(() =>
  Object.hasOwn(FACET_SQUARE_TONES, props.facet) ? (props.facet as CompletionFacet) : null,
)

/** The item whose sheet back just left: its button gets the focus, the page scrolls to it. */
const returnedCardKey = returnedFrom(`/stats/facets/${props.facet}/`)
let returnedButton: HTMLElement | null = null

function keepReturnedButton(cardKey: string, button: unknown): void {
  if (cardKey !== returnedCardKey) return
  returnedButton = (button as { $el?: HTMLElement } | null)?.$el ?? null
}

// Watched: an address typed for another facet keeps this screen, only its facet changes.
watch(
  knownFacet,
  async (facet, _before, onCleanup) => {
    let stale = false
    onCleanup(() => (stale = true))
    grid.value = null
    error.value = null
    if (!facet) {
      error.value = `Aucun type « ${props.facet} ».`
      return
    }
    try {
      const loaded = await loadFacetGrid(facet)
      if (stale) return
      grid.value = loaded
      await nextTick()
      returnedButton?.focus()
    } catch (cause) {
      if (stale) return
      console.error(cause)
      error.value = 'Impossible de calculer les statistiques.'
    }
  },
  { immediate: true },
)
</script>

<template>
  <HeaderScreen :title="knownFacet ? completionFacetName(knownFacet) : 'Complétion par type'">
    <AppTile v-if="grid" as="div" class="flex flex-col gap-3">
      <p>{{ completionText(grid) }}</p>
      <p>
        Assimilés, connus, en cours, puis les autres, chaque groupe dans l’ordre d’apprentissage. Un
        bouton ouvre la fiche.
      </p>
      <!-- Buttons on the solid tile: their text contrast is computed against it (D133). Kanji in
           the squares of the JLPT grid; words as wide as their text, wrapping (#167). -->
      <ul
        :class="
          grid.facet === 'meaning'
            ? 'grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1'
            : 'flex flex-wrap gap-1'
        "
      >
        <li
          v-for="{ cardKey, text, status } in grid.items"
          :key="cardKey"
          class="rounded-control bg-tile-solid"
        >
          <RouterLink
            :ref="(button) => keepReturnedButton(cardKey, button)"
            :to="{ name: 'facetItem', params: { facet: grid.facet, cardKey }, state: sheetState }"
            class="flex items-center justify-center rounded-control no-underline"
            :class="[
              FACET_SQUARE_TONES[grid.facet][status],
              grid.facet === 'meaning' ? 'aspect-square' : 'min-h-11 px-3',
            ]"
            :aria-label="`${text}, ${STATUS_LABELS[status]}`"
          >
            <span :lang="grid.facet === 'fr_jp' ? undefined : 'ja'">{{ text }}</span>
          </RouterLink>
        </li>
      </ul>
    </AppTile>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
