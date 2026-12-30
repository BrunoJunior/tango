<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  completionFacetName,
  completionText,
  loadFacetGrid,
  type CompletionFacet,
  type FacetGrid,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import CompletionGrid from './CompletionGrid.vue'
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
      <!-- The tone on the solid tile colour: its text contrast is computed against it (D133).
           Kanji in the squares of the JLPT grid; words as wide as their text, wrapping (#167). -->
      <CompletionGrid
        v-slot="{ item: { cardKey, text, status } }"
        :items="grid.items"
        :word-text="grid.facet === 'meaning' ? undefined : (item) => item.text"
        :word-lang="grid.facet === 'fr_jp' ? undefined : 'ja'"
        :focus-index="grid.items.findIndex((item) => item.cardKey === returnedCardKey)"
      >
        <RouterLink
          :to="{ name: 'facetItem', params: { facet: grid.facet, cardKey }, state: sheetState }"
          class="flex rounded-control bg-tile-solid no-underline"
          :aria-label="`${text}, ${STATUS_LABELS[status]}`"
        >
          <span
            :lang="grid.facet === 'fr_jp' ? undefined : 'ja'"
            class="flex grow items-center justify-center rounded-control"
            :class="[
              FACET_SQUARE_TONES[grid.facet][status],
              grid.facet === 'meaning' ? 'aspect-square' : 'min-h-11 px-3',
            ]"
            >{{ text }}</span
          >
        </RouterLink>
      </CompletionGrid>
    </AppTile>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
