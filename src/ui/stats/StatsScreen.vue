<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  completionPercentText,
  loadJlptCompletion,
  type LevelCompletion,
} from '../../application/stats.ts'
import HeaderScreen from '../shared/HeaderScreen.vue'

const completion = ref<readonly LevelCompletion[] | null>(null)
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
  <HeaderScreen title="Statistiques">
    <!-- One section per statistic, each under its own h3 (D95). -->
    <section v-if="rows" aria-labelledby="jlpt-completion" class="flex flex-col gap-3">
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
    </section>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
