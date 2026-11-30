<script setup lang="ts">
import type { FuriganaSegment } from '../domain/reference/furigana.ts'

defineProps<{ segments: readonly FuriganaSegment[] }>()
</script>

<template>
  <span lang="ja">
    <template v-for="(segment, position) in segments" :key="position">
      <ruby v-if="segment.reading"
        >{{ segment.text }}<rt>{{ segment.reading }}</rt></ruby
      >
      <template v-else>{{ segment.text }}</template>
    </template>
  </span>
</template>
