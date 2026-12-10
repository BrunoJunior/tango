<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  completionText,
  jlptLevelName,
  loadJlptGrid,
  type LevelGrid,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { STATUS_LABELS } from '../shared/status-labels.ts'
import { JLPT_SQUARE_TONES } from '../shared/tones.ts'
import { subScreenState } from '../router.ts'

/** The values of the JLPT rings of Stats, their text alternative (D119), and every kanji (D133). */
const grid = ref<readonly LevelGrid[] | null>(null)
const error = ref<string | null>(null)
const sheetState = subScreenState()

/**
 * The kanji whose sheet back just left, from the entry ahead in the history: its square gets the
 * focus, so that the page scrolls back to it (D133).
 */
const returnedFrom = returnedFromCharacter()
let returnedSquare: HTMLElement | null = null

function returnedFromCharacter(): string | null {
  const state: unknown = history.state
  if (typeof state !== 'object' || state === null || !('forward' in state)) return null
  const forward = state.forward
  if (typeof forward !== 'string' || !forward.startsWith('/stats/jlpt/')) return null
  return decodeURIComponent(forward.slice('/stats/jlpt/'.length))
}

function keepReturnedSquare(character: string, square: unknown): void {
  if (character !== returnedFrom) return
  returnedSquare = (square as { $el?: HTMLElement } | null)?.$el ?? null
}

onMounted(async () => {
  try {
    grid.value = await loadJlptGrid()
    await nextTick()
    returnedSquare?.focus()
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
        <!-- Squares on the solid tile: their text contrast is computed against it (D133). -->
        <!-- As many columns as 44 px squares fit, stretched to the full width: no gap on the right. -->
        <ul class="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
          <li
            v-for="{ character, status } in level.kanji"
            :key="character"
            class="rounded-control bg-tile-solid"
          >
            <RouterLink
              :ref="(square) => keepReturnedSquare(character, square)"
              :to="{ name: 'jlptKanji', params: { character }, state: sheetState }"
              class="flex aspect-square items-center justify-center rounded-control no-underline"
              :class="JLPT_SQUARE_TONES[jlptLevelName(level.level)][status]"
              :aria-label="`${character}, ${STATUS_LABELS[status]}`"
            >
              <span lang="ja">{{ character }}</span>
            </RouterLink>
          </li>
        </ul>
      </AppTile>
    </template>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
