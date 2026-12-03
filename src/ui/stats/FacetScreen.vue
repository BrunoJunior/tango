<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  completionFacetName,
  completionText,
  loadCompletions,
  type FacetCompletion,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ValuesTable from '../shared/ValuesTable.vue'

/** The values of the facet rings of Stats, their text alternative (D125). */
const completion = ref<readonly FacetCompletion[] | null>(null)
const error = ref<string | null>(null)

/** « Kanji », « 62 / 79 (78 %), dont 45 assimilés ; 10 en cours » (D95, D124). */
const rows = computed(() =>
  completion.value?.map(
    (facetCompletion) =>
      [completionFacetName(facetCompletion.facet), completionText(facetCompletion)] as const,
  ),
)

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
    <AppTile v-if="rows" as="div" class="flex flex-col gap-3">
      <p>
        Éléments au statut « connu » ou mieux : le sens de chaque kanji, chaque mot dans les deux
        sens, la lecture de chaque mot écrit en kanji jōyō.
      </p>
      <p>Sur les anneaux, du plus vif au plus effacé : éléments assimilés, connus, en cours.</p>
      <p>Dans l’ordre des anneaux, du centre vers l’extérieur.</p>
      <ValuesTable :headers="['Type', 'Complétés']" :rows="rows" />
    </AppTile>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
