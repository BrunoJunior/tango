<script setup lang="ts">
import { computed, useId } from 'vue'
import type { HomeCounts } from '../../application/session.ts'
import AppTile from '../shared/AppTile.vue'
import KindLines from './KindLines.vue'

/**
 * The « Réviser » tile of home, its main action: the size of the session it starts and its
 * questions by kind (D87, D128). Without a count (failed read), « Réviser » alone, still tappable.
 */
const props = defineProps<{ counts: HomeCounts | null; busy: boolean }>()
const emit = defineEmits<{ start: [] }>()

/** « 30 », or « 50 / 112 » when the cap leaves due reviews or new items out (D87). */
const sizeText = computed(() => {
  if (!props.counts) return ''
  const { questions, available } = props.counts
  return questions < available ? `${questions} / ${available}` : `${questions}`
})
const linesId = useId()
</script>

<template>
  <!-- Nothing to start: no control, only what to do instead (D51). -->
  <AppTile v-if="counts?.questions === 0" as="div">
    <p class="text-lg font-bold">Réviser</p>
    <p role="status" class="text-muted">Rien à réviser aujourd’hui, reviens demain !</p>
  </AppTile>
  <!-- Named « Réviser (30) » as the button was (D87); the lines describe it. A button holds no
       heading or list: spans only. -->
  <button
    v-else
    type="button"
    class="flex flex-col items-start rounded-tile border-2 border-accent bg-accent p-4 text-left text-on-accent shadow-soft transition duration-150 ease-out motion-safe:not-disabled:active:scale-98 disabled:opacity-50 motion-reduce:transition-none"
    :disabled="busy"
    :aria-label="counts ? `Réviser (${sizeText})` : 'Réviser'"
    :aria-describedby="counts ? linesId : undefined"
    @click="emit('start')"
  >
    <span class="text-lg font-bold">Réviser</span>
    <template v-if="counts">
      <span class="text-score font-semibold">{{ sizeText }}</span>
      <KindLines :id="linesId" :counts="counts.session" />
    </template>
  </button>
</template>
