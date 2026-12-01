<script setup lang="ts">
/**
 * Corner ribbon telling a kanji from a word (D98), in the top right corner of its positioned
 * parent: a tile, so the ribbon follows its rounded corner.
 */
defineProps<{ kind: 'kanji' | 'word' }>()
</script>

<template>
  <div class="pointer-events-none absolute top-0 right-0 size-20 overflow-hidden rounded-tr-tile">
    <span
      class="absolute top-5 -right-8 w-32 rotate-45 py-0.5 text-center text-ribbon font-semibold text-on-accent"
      :class="kind === 'kanji' ? 'bg-ribbon-kanji' : 'bg-ribbon-word'"
    >
      {{ kind === 'kanji' ? 'Kanji' : 'Vocabulaire' }}
    </span>
  </div>
</template>
