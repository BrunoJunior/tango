<script setup lang="ts">
import type { Component } from 'vue'

/**
 * A glass tile (D105, D126): translucent over the colour patches, without blur, opaque when the
 * phone asks for less transparency. Attributes fall through to `as`.
 */
withDefaults(defineProps<{ as?: string | Component }>(), { as: 'section' })
</script>

<template>
  <component
    :is="as"
    class="rounded-tile border border-tile-edge bg-tile p-4 shadow-soft transparency-reduce:bg-tile-solid"
  >
    <slot />
  </component>
</template>
