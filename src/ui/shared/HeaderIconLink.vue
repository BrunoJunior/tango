<script setup lang="ts">
import { RouterLink, useRoute, useRouter } from 'vue-router'

/** A header icon leading to a header screen; the icon's paths go in the slot (D84). */
const props = defineProps<{ to: 'stats' | 'backup' | 'settings'; label: string }>()
const route = useRoute()
const router = useRouter()

/**
 * Back when the screen is the one just behind (Stats under one of its sub-screens): it would
 * otherwise be in the history twice (D98).
 */
function open(event: MouseEvent, navigate: (event: MouseEvent) => unknown): void {
  const state: unknown = history.state
  const behind = typeof state === 'object' && state !== null && 'back' in state && state.back
  if (behind !== router.resolve({ name: props.to }).fullPath) return void navigate(event)
  event.preventDefault()
  router.back()
}
</script>

<template>
  <!-- Replace away from home: at most one screen above home, so back always leads home (D82). -->
  <RouterLink
    v-slot="{ href, navigate, isExactActive }"
    :to="{ name: to }"
    :replace="route.name !== 'home'"
    custom
  >
    <a
      :href="href"
      :aria-label="label"
      :aria-current="isExactActive ? 'page' : undefined"
      class="flex size-12 items-center justify-center rounded-control text-accent transition-colors duration-150 ease-out aria-[current=page]:bg-selected motion-reduce:transition-none"
      @click="open($event, navigate)"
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
    </a>
  </RouterLink>
</template>
