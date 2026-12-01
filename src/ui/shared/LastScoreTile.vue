<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { scoreText } from '../../application/session.ts'
import { SCORE_CHART_SESSIONS, type FinishedSession } from '../../application/stats.ts'
import { subScreenState } from '../router.ts'
import AppTile from './AppTile.vue'
import BarChart from './BarChart.vue'

/** The « Dernière note » tile of home and Stats, opening the scores sub-screen (D109). */
const props = withDefaults(
  defineProps<{
    /** The last finished sessions, oldest first; at least one. */
    scores: readonly FinishedSession[]
    heading?: 'h2' | 'h3'
  }>(),
  { heading: 'h2' },
)

const sessionDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const last = computed(() => props.scores.at(-1))
const values = computed(() => props.scores.map(({ score }) => score))

// Read when the tile shows, on its screen's history entry (D98).
const scoresState = subScreenState()
</script>

<template>
  <!-- The whole tile is a link to the sub-screen, whose table is the chart's text alternative. -->
  <section v-if="last" aria-labelledby="last-score">
    <AppTile
      :as="RouterLink"
      :to="{ name: 'scores', state: scoresState }"
      class="flex flex-col gap-3 text-ink no-underline"
    >
      <div class="flex items-center gap-3">
        <div class="flex-1">
          <component :is="heading" id="last-score" class="text-lg font-bold">
            Dernière note
          </component>
          <p class="text-score font-semibold text-accent">{{ scoreText(last.score) }}</p>
          <p class="text-muted">Session terminée le {{ sessionDate.format(last.endedAt) }}</p>
        </div>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          class="size-6 text-accent"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        >
          <path d="M9 5l7 7-7 7" />
        </svg>
      </div>
      <!-- Describes the hidden drawing only: kept out of the link's name. -->
      <p aria-hidden="true" class="text-muted">
        Les {{ SCORE_CHART_SESSIONS }} dernières sessions terminées au plus, la plus récente à
        droite.
      </p>
      <BarChart
        :values="values"
        :places="SCORE_CHART_SESSIONS"
        :max="20"
        max-text="20"
        tone="accent"
      />
    </AppTile>
  </section>
</template>
