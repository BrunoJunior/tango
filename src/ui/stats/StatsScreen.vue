<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { loadMostFailed } from '../../application/session.ts'
import {
  completionPercentText,
  loadDailyActivity,
  loadJlptCompletion,
  loadLatestScores,
  type DailyActivity,
  type FinishedSession,
  type LevelCompletion,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import BarChart from '../shared/BarChart.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import LastScoreTile from '../shared/LastScoreTile.vue'
import { subScreenState } from '../router.ts'

const completion = ref<readonly LevelCompletion[] | null>(null)
/** Number of most failed items; null until read. */
const mostFailedCount = ref<number | null>(null)
const daily = ref<readonly DailyActivity[] | null>(null)
/** The last finished sessions, oldest first; null until read (D109). */
const scores = ref<readonly FinishedSession[] | null>(null)
const error = ref<string | null>(null)

/** One row per level, its text the equivalent of its bar: « 2 / 79 (2 %) ». */
const rows = computed(() =>
  completion.value?.map(({ level, completed, total }) => ({
    id: `jlpt-${level ?? 'none'}`,
    name: level ?? 'Hors JLPT',
    completed,
    total,
    share: `${completed} / ${total} (${completionPercentText(completed, total)})`,
  })),
)

const axisDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const tableDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** Values of the two daily charts and the texts of their tables (D99). */
const charts = computed(() => {
  if (!daily.value) return null
  const days = daily.value.map(({ day }) => new Date(`${day}T12:00`))
  const maxAnswers = Math.max(1, ...daily.value.map(({ answers }) => answers))
  return {
    // First and last day under the charts, each day in the tables.
    range: [days[0], days.at(-1)].map((day) => (day ? axisDate.format(day) : '')),
    days: days.map((day) => tableDate.format(day)),
    answers: daily.value.map(({ answers }) => answers),
    maxAnswers,
    answerTexts: daily.value.map(({ answers }) => String(answers)),
    errorRates: daily.value.map(({ errorRate }) => errorRate),
    errorTexts: daily.value.map(({ answers, errors, errorRate }) =>
      errorRate === null
        ? 'aucune réponse'
        : `${Math.round(errorRate * 100)}\u00a0% (${errors} / ${answers})`,
    ),
  }
})

// Read when Stats shows: its own history entry (D98).
const browseState = subScreenState()

onMounted(async () => {
  try {
    const [levels, mostFailed, latestScores, activity] = await Promise.all([
      loadJlptCompletion(),
      loadMostFailed(),
      loadLatestScores(),
      loadDailyActivity(new Date()),
    ])
    completion.value = levels
    mostFailedCount.value = mostFailed.length
    scores.value = latestScores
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
    <AppTile v-if="rows" aria-labelledby="jlpt-completion" class="flex flex-col gap-3">
      <h3 id="jlpt-completion" class="text-lg font-bold">Complétion JLPT</h3>
      <p>Kanji au statut « connu » ou mieux. Les mots n’ont pas de niveau JLPT.</p>
      <ul class="flex flex-col gap-3">
        <li v-for="row in rows" :key="row.id">
          <div class="flex justify-between gap-2">
            <span :id="row.id" class="font-bold">{{ row.name }}</span>
            <span>{{ row.share }}</span>
          </div>
          <progress
            :value="row.completed"
            :max="row.total"
            :aria-labelledby="row.id"
            class="block h-2 w-full appearance-none overflow-hidden rounded-full bg-selected [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-selected [&::-webkit-progress-value]:bg-accent"
          ></progress>
        </li>
      </ul>
    </AppTile>
    <!-- A tile opening the browse screen, pushed above Stats (D98); not a link when empty. -->
    <section v-if="mostFailedCount !== null" aria-labelledby="most-failed">
      <AppTile
        :as="mostFailedCount > 0 ? RouterLink : 'div'"
        :to="mostFailedCount > 0 ? { name: 'mostFailed', state: browseState } : undefined"
        class="flex items-center gap-3 text-ink no-underline"
      >
        <div class="flex-1">
          <h3 id="most-failed" class="text-lg font-bold">Les plus ratés</h3>
          <p v-if="mostFailedCount > 0" class="text-2xl font-semibold text-accent">
            {{ mostFailedCount }} {{ mostFailedCount === 1 ? 'élément' : 'éléments' }}
          </p>
          <p v-else>Aucun élément oublié pour l’instant.</p>
        </div>
        <svg
          v-if="mostFailedCount > 0"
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
      </AppTile>
    </section>
    <!-- Home's tile, below the most failed one; none without a finished session (D109). -->
    <LastScoreTile v-if="scores?.length" :scores="scores" heading="h3" />
    <!-- Daily charts last, below the tiles (D99). -->
    <template v-if="charts">
      <AppTile aria-labelledby="daily-answers" class="flex flex-col gap-3">
        <h3 id="daily-answers" class="text-lg font-bold">Réponses par jour</h3>
        <p>Les 30 derniers jours d’étude, aujourd’hui compris.</p>
        <BarChart
          :range="charts.range"
          label-column="Jour"
          :labels="charts.days"
          :values="charts.answers"
          :max="charts.maxAnswers"
          :max-text="String(charts.maxAnswers)"
          tone="accent"
          column="Réponses"
          :texts="charts.answerTexts"
        />
      </AppTile>
      <AppTile aria-labelledby="daily-errors" class="flex flex-col gap-3">
        <h3 id="daily-errors" class="text-lg font-bold">Taux d’erreur par jour</h3>
        <p>
          Part des réponses « J’avais faux », « Je ne sais pas » et QCM ratés. Pas de barre les
          jours sans réponse.
        </p>
        <BarChart
          :range="charts.range"
          label-column="Jour"
          :labels="charts.days"
          :values="charts.errorRates"
          :max="1"
          :max-text="'100\u00a0%'"
          tone="error"
          column="Taux d’erreur"
          :texts="charts.errorTexts"
        />
      </AppTile>
    </template>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
