<script setup lang="ts">
import type { Component } from 'vue'

/**
 * A frosted glass tile (D105): translucent and blurring the colour patches behind it, opaque when
 * the blur is missing or the phone asks for less transparency. Attributes fall through to `as`.
 */
withDefaults(defineProps<{ as?: string | Component }>(), { as: 'section' })
</script>

<template>
  <component
    :is="as"
    class="rounded-tile border border-tile-edge bg-tile-solid p-4 shadow-soft supports-backdrop-filter:bg-tile supports-backdrop-filter:backdrop-blur-[14px] supports-backdrop-filter:backdrop-saturate-140 transparency-reduce:bg-tile-solid transparency-reduce:backdrop-filter-none"
  >
    <slot />
  </component>
</template>
