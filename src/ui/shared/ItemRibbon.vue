<script setup lang="ts">
import { computed } from 'vue'
import type { WordFacet } from '../../application/session.ts'
import { FACET_TONES } from './tones.ts'

/**
 * Corner ribbon telling a kanji from a word (D98), in the top right corner of its positioned
 * parent: a tile, so the ribbon follows its rounded corner. Its colour is the facet's: the kanji
 * meaning, or the facet the word is asked or shown by (D125).
 */
const props = defineProps<{ item: { kind: 'kanji' } | { kind: 'word'; facet: WordFacet } }>()

const tone = computed(() => FACET_TONES[props.item.kind === 'kanji' ? 'meaning' : props.item.facet])
</script>

<template>
  <div class="pointer-events-none absolute top-0 right-0 size-20 overflow-hidden rounded-tr-tile">
    <span
      class="absolute top-5 -right-8 w-32 rotate-45 py-0.5 text-center text-ribbon font-semibold text-on-accent"
      :class="tone.background"
    >
      {{ item.kind === 'kanji' ? 'Kanji' : 'Vocabulaire' }}
    </span>
  </div>
</template>
