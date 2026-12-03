<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  completionPercentText,
  jlptLevelName,
  loadJlptCompletion,
  type LevelCompletion,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ValuesTable from '../shared/ValuesTable.vue'

/** The values of the JLPT rings of Stats, their text alternative (D119). */
const completion = ref<readonly LevelCompletion[] | null>(null)
const error = ref<string | null>(null)

/** « N5 », « 62 / 79 (78 %) » (D95). */
const rows = computed(() =>
  completion.value?.map(
    ({ level, known, mastered, total }) =>
      [
        jlptLevelName(level),
        `${known + mastered} / ${total} (${completionPercentText(known + mastered, total)})`,
      ] as const,
  ),
)

onMounted(async () => {
  try {
    completion.value = await loadJlptCompletion()
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})
</script>

<template>
  <HeaderScreen title="Complétion JLPT">
    <AppTile v-if="rows" as="div" class="flex flex-col gap-3">
      <p>Kanji au statut « connu » ou mieux. Les mots n’ont pas de niveau JLPT.</p>
      <p>Sur les anneaux, du plus vif au plus effacé : kanji assimilés, connus, en cours.</p>
      <p>Dans l’ordre des anneaux, du centre vers l’extérieur.</p>
      <ValuesTable :headers="['Niveau', 'Kanji complétés']" :rows="rows" />
    </AppTile>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
