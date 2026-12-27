<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  completionFacetName,
  completionText,
  loadCompletions,
  type FacetCompletion,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import TileChevron from '../shared/TileChevron.vue'
import { subScreenState } from '../router.ts'

/** The values of the facet rings of Stats (D125), a tile per facet opening its grid (#167). */
const completion = ref<readonly FacetCompletion[] | null>(null)
const error = ref<string | null>(null)
const gridState = subScreenState()

onMounted(async () => {
  try {
    completion.value = (await loadCompletions()).facets
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})
</script>

<template>
  <HeaderScreen title="Complétion par type">
    <template v-if="completion">
      <AppTile as="div" class="flex flex-col gap-3">
        <p>
          Éléments au statut « connu » ou mieux : le sens de chaque kanji, chaque mot dans les deux
          sens, la lecture de chaque mot écrit en kanji jōyō.
        </p>
        <p>Sur les anneaux, du plus vif au plus effacé : éléments assimilés, connus, en cours.</p>
        <p>
          Dans l’ordre des anneaux, du centre vers l’extérieur. Un type ouvre la liste de ses
          éléments.
        </p>
      </AppTile>
      <!-- One tile per facet, named by its title (D98). -->
      <section
        v-for="facet in completion"
        :key="facet.facet"
        :aria-labelledby="`facet-${facet.facet}`"
      >
        <AppTile
          :as="RouterLink"
          :to="{ name: 'facetGrid', params: { facet: facet.facet }, state: gridState }"
          class="flex items-center gap-3 text-ink no-underline"
        >
          <div class="flex-1">
            <h3 :id="`facet-${facet.facet}`" class="text-lg font-bold">
              {{ completionFacetName(facet.facet) }}
            </h3>
            <p>{{ completionText(facet) }}</p>
          </div>
          <TileChevron />
        </AppTile>
      </section>
    </template>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
