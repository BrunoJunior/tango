<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { scoreText } from '../../application/session.ts'
import {
  loadLatestScores,
  SCORE_CHART_SESSIONS,
  type FinishedSession,
} from '../../application/stats.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ValuesTable from '../shared/ValuesTable.vue'

/** The sessions of the « Dernière note » chart, oldest first; null until read (D109). */
const scores = ref<readonly FinishedSession[] | null>(null)
const error = ref<string | null>(null)

// Two sessions may end the same day: the time tells them apart.
const sessionTime = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

onMounted(async () => {
  try {
    scores.value = await loadLatestScores()
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les notes.'
  }
})
</script>

<template>
  <HeaderScreen title="Dernières notes">
    <AppTile v-if="scores && scores.length > 0" as="div" class="flex flex-col gap-3">
      <p>
        Les {{ SCORE_CHART_SESSIONS }} dernières sessions terminées au plus, dans l’ordre du
        graphique : la plus récente en bas.
      </p>
      <ValuesTable
        :headers="['Session', 'Note']"
        :rows="scores.map(({ endedAt, score }) => [sessionTime.format(endedAt), scoreText(score)])"
      />
    </AppTile>
    <p v-else-if="scores">Aucune session terminée pour l’instant.</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
