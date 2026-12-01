<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { scoreText } from '../../application/session.ts'
import { AVERAGE_MONTHS, type AverageScore } from '../../application/stats.ts'
import { subScreenState } from '../router.ts'
import AppTile from './AppTile.vue'
import BarChart from './BarChart.vue'
import TileChevron from './TileChevron.vue'

/** The « Moyenne » tile of home and Stats, opening the monthly averages sub-screen (D111). */
withDefaults(
  defineProps<{
    average: AverageScore
    heading?: 'h2' | 'h3'
  }>(),
  { heading: 'h2' },
)

// Read when the tile shows, on its screen's history entry (D98).
const averageState = subScreenState()
</script>

<template>
  <!-- The whole tile is a link to the sub-screen, whose table is the chart's text alternative. -->
  <section aria-labelledby="average-score">
    <AppTile
      :as="RouterLink"
      :to="{ name: 'average', state: averageState }"
      class="flex flex-col gap-3 text-ink no-underline"
    >
      <div class="flex items-center gap-3">
        <div class="flex-1">
          <component :is="heading" id="average-score" class="text-lg font-bold">
            Moyenne
          </component>
          <p class="text-score font-semibold text-accent">{{ scoreText(average.overall) }}</p>
          <p class="text-muted">Toutes les sessions terminées</p>
        </div>
        <TileChevron />
      </div>
      <!-- Describes the hidden drawing only: kept out of the link's name. -->
      <p aria-hidden="true" class="text-muted">
        Moyenne de chacun des {{ AVERAGE_MONTHS }} derniers mois, le mois en cours à droite. Pas de
        barre les mois sans session terminée.
      </p>
      <BarChart
        :values="average.months.map(({ score }) => score)"
        :max="20"
        max-text="20"
        tone="accent"
      />
    </AppTile>
  </section>
</template>
