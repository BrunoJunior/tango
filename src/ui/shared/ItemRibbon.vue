<script setup lang="ts">
import { computed } from 'vue'
import type { Status, WordFacet } from '../../application/session.ts'
import { FACET_TONES } from './tones.ts'

/**
 * Corner ribbon telling a kanji from a word (D98), in the top right corner of its positioned
 * parent: a tile, so the ribbon follows its rounded corner. Its colour is the facet's: the kanji
 * meaning, or the facet the word is asked or shown by (D125). A new card (status `new`) also gets
 * a gold "Nouveau" ribbon in the top left corner, the mirror of the first (D130).
 */
const props = defineProps<{
  item: ({ kind: 'kanji' } | { kind: 'word'; facet: WordFacet }) & { status: Status }
}>()

const tone = computed(() => FACET_TONES[props.item.kind === 'kanji' ? 'meaning' : props.item.facet])
</script>

<template>
  <!-- Sizes in px, text included: in rem, at 200 % text size on 320 px, the two ribbons met over
       the heading (D144). The corner keeps the tile's radius. -->
  <div
    v-if="item.status === 'new'"
    class="pointer-events-none absolute top-0 left-0 size-[80px] overflow-hidden rounded-tl-tile"
  >
    <span
      class="absolute top-[20px] -left-[32px] w-[128px] -rotate-45 bg-new-ribbon py-[2px] text-center text-ribbon font-semibold text-on-new-ribbon"
    >
      Nouveau
    </span>
  </div>
  <div
    class="pointer-events-none absolute top-0 right-0 size-[80px] overflow-hidden rounded-tr-tile"
  >
    <span
      class="absolute top-[20px] -right-[32px] w-[128px] rotate-45 py-[2px] text-center text-ribbon font-semibold text-on-accent"
      :class="tone.background"
    >
      {{ item.kind === 'kanji' ? 'Kanji' : 'Vocabulaire' }}
    </span>
  </div>
</template>
