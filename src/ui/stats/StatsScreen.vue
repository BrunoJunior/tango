<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { loadMostFailed } from '../../application/session.ts'
import {
  CHART_DAYS,
  completionFacetName,
  countChartMax,
  jlptLevelName,
  rateChartMax,
  loadAverageScore,
  loadDailyActivity,
  loadFacetCompletion,
  loadJlptCompletion,
  loadLatestScores,
  type AverageScore,
  type DailyActivity,
  type FacetCompletion,
  type FinishedSession,
  type LevelCompletion,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import AverageScoreTile from '../shared/AverageScoreTile.vue'
import BarChart from '../shared/BarChart.vue'
import CompletionRings from './CompletionRings.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import LastScoreTile from '../shared/LastScoreTile.vue'
import TileChevron from '../shared/TileChevron.vue'
import { FACET_TONES, JLPT_TONES } from '../shared/tones.ts'
import { subScreenState } from '../router.ts'

const levels = ref<readonly LevelCompletion[] | null>(null)
const facets = ref<readonly FacetCompletion[] | null>(null)
/** Number of most failed items; null until read. */
const mostFailedCount = ref<number | null>(null)
const daily = ref<readonly DailyActivity[] | null>(null)
/** The last finished sessions, oldest first; null until read (D109). */
const scores = ref<readonly FinishedSession[] | null>(null)
/** Average of the finished sessions; null until read, or without one (D111). */
const average = ref<AverageScore | null>(null)
const error = ref<string | null>(null)

/** The rings of the JLPT completion, N5 inner (D119). */
const jlptRings = computed(() =>
  levels.value?.map((level) => {
    const name = jlptLevelName(level.level)
    return { name, tone: JLPT_TONES[name], completion: level }
  }),
)
/** The rings of the facet completion, kanji inner (D125). */
const facetRings = computed(() =>
  facets.value?.map((facet) => ({
    name: completionFacetName(facet.facet),
    tone: FACET_TONES[facet.facet],
    completion: facet,
  })),
)

/** Values of the two daily charts (D99); their tables are on the sub-screens (D110). */
const charts = computed(() => {
  if (!daily.value) return null
  const days = daily.value.map(({ day }) => day)
  return {
    days,
    answers: daily.value.map(({ answers }) => answers),
    maxAnswers: countChartMax(Math.max(...daily.value.map(({ answers }) => answers))),
    errorRates: daily.value.map(({ errorRate }) => errorRate),
    maxErrorRate: rateChartMax(Math.max(...daily.value.map(({ errorRate }) => errorRate ?? 0))),
  }
})

// Read when Stats shows: its own history entry, under each of its sub-screens (D98).
const subScreen = subScreenState()

onMounted(async () => {
  try {
    const now = new Date()
    const [jlpt, byFacet, mostFailed, latestScores, averaged, activity] = await Promise.all([
      loadJlptCompletion(),
      loadFacetCompletion(),
      loadMostFailed(now),
      loadLatestScores(),
      loadAverageScore(now),
      loadDailyActivity(now),
    ])
    levels.value = jlpt
    facets.value = byFacet
    mostFailedCount.value = mostFailed.length
    scores.value = latestScores
    average.value = averaged
    daily.value = activity
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})
</script>

<template>
  <HeaderScreen title="Statistiques">
    <!-- One section per statistic, each under its own h3 (D95). -->
    <!-- The rings and their legend only, hidden: the whole tile, named by its title, opens their
         table, a sub-screen of Stats (D110, D119). The two completion tiles under each other, side
         by side on a wide screen, their rings at one scale (D125). -->
    <div v-if="jlptRings && facetRings" class="grid gap-3 sm:grid-cols-2">
      <section aria-labelledby="jlpt-completion">
        <AppTile
          :as="RouterLink"
          :to="{ name: 'jlpt', state: subScreen }"
          class="flex h-full flex-col gap-3 text-ink no-underline"
        >
          <div class="flex items-center gap-3">
            <h3 id="jlpt-completion" class="flex-1 text-lg font-bold">Complétion JLPT</h3>
            <TileChevron />
          </div>
          <CompletionRings :groups="jlptRings" />
        </AppTile>
      </section>
      <!-- The same tile by facet, kanji at the centre (D125). -->
      <section aria-labelledby="facet-completion">
        <AppTile
          :as="RouterLink"
          :to="{ name: 'facets', state: subScreen }"
          class="flex h-full flex-col gap-3 text-ink no-underline"
        >
          <div class="flex items-center gap-3">
            <h3 id="facet-completion" class="flex-1 text-lg font-bold">Complétion par type</h3>
            <TileChevron />
          </div>
          <CompletionRings :groups="facetRings" />
        </AppTile>
      </section>
    </div>
    <!-- A tile opening the browse screen, pushed above Stats (D98); not a link when empty. -->
    <section v-if="mostFailedCount !== null" aria-labelledby="most-failed">
      <AppTile
        :as="mostFailedCount > 0 ? RouterLink : 'div'"
        :to="mostFailedCount > 0 ? { name: 'mostFailed', state: subScreen } : undefined"
        class="flex items-center gap-3 text-ink no-underline"
      >
        <div class="flex-1">
          <h3 id="most-failed" class="text-lg font-bold">Les plus ratés</h3>
          <p v-if="mostFailedCount > 0" class="text-2xl font-semibold text-accent">
            {{ mostFailedCount }} {{ mostFailedCount === 1 ? 'élément' : 'éléments' }}
          </p>
          <p v-else>Aucun élément à revoir pour l’instant.</p>
        </div>
        <TileChevron v-if="mostFailedCount > 0" />
      </AppTile>
    </section>
    <!-- Home's tile, below the most failed one; none without a finished session (D109). -->
    <LastScoreTile v-if="scores" :scores="scores" heading="h3" />
    <!-- Next to the last score; none without a finished session (D111). -->
    <AverageScoreTile v-if="average" :average="average" heading="h3" />
    <!-- Daily charts last, below the tiles (D99); each tile opens its values, a sub-screen of
         Stats whose table is the chart's text alternative (D110). The sentences describe the
         hidden drawing: kept out of the link's name, like the chart. -->
    <template v-if="charts">
      <section aria-labelledby="daily-answers">
        <AppTile
          :as="RouterLink"
          :to="{ name: 'dailyAnswers', state: subScreen }"
          class="flex flex-col gap-3 text-ink no-underline"
        >
          <div class="flex items-center gap-3">
            <h3 id="daily-answers" class="flex-1 text-lg font-bold">Réponses par jour</h3>
            <TileChevron />
          </div>
          <p aria-hidden="true">
            Les {{ CHART_DAYS }} derniers jours d’étude, aujourd’hui compris.
          </p>
          <BarChart
            :days="charts.days"
            :values="charts.answers"
            :max="charts.maxAnswers"
            tone="accent"
          />
        </AppTile>
      </section>
      <section aria-labelledby="daily-errors">
        <AppTile
          :as="RouterLink"
          :to="{ name: 'dailyErrors', state: subScreen }"
          class="flex flex-col gap-3 text-ink no-underline"
        >
          <div class="flex items-center gap-3">
            <h3 id="daily-errors" class="flex-1 text-lg font-bold">Taux d’erreur par jour</h3>
            <TileChevron />
          </div>
          <p aria-hidden="true">
            Part des réponses « J’avais faux », « Je ne sais pas » et QCM ratés. Pas de barre les
            jours sans réponse.
          </p>
          <BarChart
            :days="charts.days"
            :values="charts.errorRates"
            :max="charts.maxErrorRate"
            percent
            tone="error"
          />
        </AppTile>
      </section>
    </template>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
