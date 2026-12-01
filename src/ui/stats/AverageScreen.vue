<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { scoreText } from '../../application/session.ts'
import {
  AVERAGE_MONTHS,
  loadAverageScore,
  type AverageScore,
  type MonthlyAverage,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ValuesTable from '../shared/ValuesTable.vue'

/** The « Moyenne » months; undefined until read, null without a finished session (D111). */
const average = ref<AverageScore | null | undefined>(undefined)
const error = ref<string | null>(null)

const tableMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' })

/** Text of a month's value: « 14,2 / 20 (3 sessions) », or « aucune session ». */
function valueText({ score, sessions }: MonthlyAverage): string {
  if (score === null) return 'aucune session'
  return `${scoreText(score)} (${sessions} ${sessions === 1 ? 'session' : 'sessions'})`
}

const rows = computed(() =>
  average.value?.months.map(
    (month) => [tableMonth.format(new Date(`${month.month}-01T12:00`)), valueText(month)] as const,
  ),
)

onMounted(async () => {
  try {
    average.value = await loadAverageScore(new Date())
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer la moyenne.'
  }
})
</script>

<template>
  <HeaderScreen title="Moyenne par mois">
    <AppTile v-if="rows" as="div" class="flex flex-col gap-3">
      <p>
        Les {{ AVERAGE_MONTHS }} derniers mois, le mois en cours compris, dans l’ordre du graphique,
        le plus récent en bas. Chaque note compte selon le nombre de réponses de sa session. Entre
        parenthèses, le nombre de sessions terminées.
      </p>
      <ValuesTable :headers="['Mois', 'Moyenne']" :rows="rows" />
    </AppTile>
    <p v-else-if="average === null">Aucune session terminée pour l’instant.</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
