<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  completionText,
  jlptLevelName,
  loadJlptGrid,
  type LevelGrid,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import CompletionGrid from './CompletionGrid.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { STATUS_LABELS } from '../shared/status-labels.ts'
import { JLPT_SQUARE_TONES } from '../shared/tones.ts'
import { returnedFrom, subScreenState } from '../router.ts'

/** The values of the JLPT rings of Stats, their text alternative (D119), and every kanji (D133). */
const grid = ref<readonly LevelGrid[] | null>(null)
const error = ref<string | null>(null)
const sheetState = subScreenState()

/** The kanji whose sheet back just left: its square gets the focus, the page scrolls to it (D133). */
const returnedCharacter = returnedFrom('/stats/jlpt/')

onMounted(async () => {
  try {
    grid.value = await loadJlptGrid()
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})
</script>

<template>
  <HeaderScreen title="Complétion JLPT">
    <template v-if="grid">
      <AppTile as="div" class="flex flex-col gap-3">
        <p>Kanji au statut « connu » ou mieux. Les mots n’ont pas de niveau JLPT.</p>
        <p>Sur les anneaux, du plus vif au plus effacé : kanji assimilés, connus, en cours.</p>
        <p>Un bloc par niveau, dans l’ordre des anneaux, du centre vers l’extérieur.</p>
        <p>
          Dans un bloc, un carré par kanji, de la même teinte : assimilés, connus, en cours, puis
          les autres, chaque groupe dans l’ordre d’apprentissage. Un carré ouvre la fiche du kanji.
        </p>
      </AppTile>
      <AppTile
        v-for="level in grid"
        :key="jlptLevelName(level.level)"
        as="section"
        :aria-labelledby="`jlpt-${jlptLevelName(level.level)}`"
        class="flex flex-col gap-3"
      >
        <h3 :id="`jlpt-${jlptLevelName(level.level)}`" class="text-lg font-bold">
          {{ jlptLevelName(level.level) }}
        </h3>
        <p>{{ completionText(level) }}</p>
        <!-- The tone on the solid tile colour: its text contrast is computed against it (D133). -->
        <CompletionGrid
          v-slot="{ item: { character, status } }"
          :items="level.kanji"
          :focus-index="level.kanji.findIndex((kanji) => kanji.character === returnedCharacter)"
        >
          <RouterLink
            :to="{ name: 'jlptKanji', params: { character }, state: sheetState }"
            class="flex rounded-control bg-tile-solid no-underline"
            :aria-label="`${character}, ${STATUS_LABELS[status]}`"
          >
            <span
              lang="ja"
              class="flex aspect-square grow items-center justify-center rounded-control"
              :class="JLPT_SQUARE_TONES[jlptLevelName(level.level)][status]"
              >{{ character }}</span
            >
          </RouterLink>
        </CompletionGrid>
      </AppTile>
    </template>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
