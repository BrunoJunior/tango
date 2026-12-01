<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CHART_DAYS, loadDailyActivity, type DailyActivity } from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ValuesTable from '../shared/ValuesTable.vue'

/** The values of one daily chart of Stats, its text alternative (D99, D110). */
const props = defineProps<{ chart: 'answers' | 'errors' }>()

const daily = ref<readonly DailyActivity[] | null>(null)
const error = ref<string | null>(null)

const tableDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** Text of a day's value: « 3 », or « 67 % (2 / 3) », or « aucune réponse ». */
function valueText({ answers, errors, errorRate }: DailyActivity): string {
  if (props.chart === 'answers') return String(answers)
  return errorRate === null
    ? 'aucune réponse'
    : `${Math.round(errorRate * 100)}\u00a0% (${errors} / ${answers})`
}

const rows = computed(() =>
  daily.value?.map(
    (activity) =>
      [tableDate.format(new Date(`${activity.day}T12:00`)), valueText(activity)] as const,
  ),
)

onMounted(async () => {
  try {
    daily.value = await loadDailyActivity(new Date())
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})
</script>

<template>
  <HeaderScreen :title="chart === 'answers' ? 'Réponses par jour' : 'Taux d’erreur par jour'">
    <AppTile v-if="rows" as="div" class="flex flex-col gap-3">
      <p v-if="chart === 'errors'">
        Part des réponses « J’avais faux », « Je ne sais pas » et QCM ratés.
      </p>
      <p>
        Les {{ CHART_DAYS }} derniers jours d’étude, aujourd’hui compris, dans l’ordre du graphique,
        le plus récent en bas.
      </p>
      <ValuesTable
        :headers="['Jour', chart === 'answers' ? 'Réponses' : 'Taux d’erreur']"
        :rows="rows"
      />
    </AppTile>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
