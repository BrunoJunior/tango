<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { loadMostFailed } from '../../application/session.ts'
import {
  completionPercentText,
  loadJlptCompletion,
  type LevelCompletion,
} from '../../application/stats.ts'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { subScreenState } from '../router.ts'

const completion = ref<readonly LevelCompletion[] | null>(null)
/** Number of most failed items; null until read. */
const mostFailedCount = ref<number | null>(null)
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

// Read when Stats shows: its own history entry (D98).
const browseState = subScreenState()

onMounted(async () => {
  try {
    const [levels, mostFailed] = await Promise.all([loadJlptCompletion(), loadMostFailed()])
    completion.value = levels
    mostFailedCount.value = mostFailed.length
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
    <!-- A tile opening the browse screen, pushed above Stats (D98); not a link when empty. -->
    <section v-if="mostFailedCount !== null" aria-labelledby="most-failed">
      <component
        :is="mostFailedCount > 0 ? RouterLink : 'div'"
        :to="mostFailedCount > 0 ? { name: 'mostFailed', state: browseState } : undefined"
        class="flex items-center gap-3 rounded-lg border-2 border-border p-4 text-ink no-underline"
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
      </component>
    </section>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
