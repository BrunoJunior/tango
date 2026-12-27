<script setup lang="ts">
import { computed } from 'vue'
import type { KindCounts } from '../../application/session.ts'

/** One line per kind with items, in a fixed display order, on the home tiles (D128). */
const props = defineProps<{ counts: KindCounts }>()

const KIND_NAMES: Readonly<Record<keyof KindCounts, string>> = {
  kanji: 'Kanji',
  jp_fr: 'Mots',
  fr_jp: 'Français → japonais',
  reading: 'Lectures',
}

const lines = computed(() =>
  (Object.keys(KIND_NAMES) as (keyof KindCounts)[])
    .filter((kind) => props.counts[kind] > 0)
    .map((kind) => ({ kind, text: `${KIND_NAMES[kind]} : ${props.counts[kind]}` })),
)
</script>

<template>
  <!-- Spans: the lines also sit in a button, which holds no list. -->
  <span class="flex flex-col">
    <span v-for="line in lines" :key="line.kind">{{ line.text }}</span>
  </span>
</template>
