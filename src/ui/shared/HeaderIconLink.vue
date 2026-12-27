<script setup lang="ts">
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { goBack, openAboveHome, stepsToHome } from '../router.ts'

/** A header icon leading to a header screen; the icon's paths go in the slot (D84). */
const props = defineProps<{ to: 'search' | 'stats' | 'settings'; label: string }>()
const route = useRoute()
const router = useRouter()

/**
 * Back when the screen is the one just behind (Search, Stats or Settings under one of its
 * sub-screens): it would otherwise be in the history twice (D98). From any other sub-screen two to
 * four above home (the sheet of a kanji of the JLPT grid, D133; a facet grid and its sheet, D142),
 * back to home then open the screen, so that back from it leads home (D82).
 */
function open(event: MouseEvent, navigate: (event: MouseEvent) => unknown): void {
  const state: unknown = history.state
  const behind = typeof state === 'object' && state !== null && 'back' in state && state.back
  if (behind === router.resolve({ name: props.to }).fullPath) {
    event.preventDefault()
    void goBack(1)
  } else if ((stepsToHome() ?? 0) >= 2) {
    event.preventDefault()
    void openAboveHome(props.to)
  } else navigate(event)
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
    <!-- Sizes in px, not rem: only text grows with the text size, the header stays on one line (D84). -->
    <a
      :href="href"
      :aria-label="label"
      :aria-current="isExactActive ? 'page' : undefined"
      class="flex size-[48px] items-center justify-center rounded-control text-accent transition-colors duration-150 ease-out aria-[current=page]:bg-selected motion-reduce:transition-none"
      @click="open($event, navigate)"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="size-[28px]"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <slot />
      </svg>
    </a>
  </RouterLink>
</template>
