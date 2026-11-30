<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'

/** A header icon leading to a header screen; the icon's paths go in the slot (D84). */
defineProps<{ to: 'stats' | 'backup' | 'settings'; label: string }>()
const route = useRoute()
</script>

<template>
  <!-- Replace away from home: at most one screen above home, so back always leads home (D82). -->
  <RouterLink
    :to="{ name: to }"
    :replace="route.name !== 'home'"
    :aria-label="label"
    class="flex size-12 items-center justify-center rounded-lg text-accent aria-[current=page]:bg-selected"
  >
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      class="size-7"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linejoin="round"
    >
      <slot />
    </svg>
  </RouterLink>
</template>
