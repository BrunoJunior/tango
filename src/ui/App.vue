<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppButton from './shared/AppButton.vue'
import HeaderIconLink from './shared/HeaderIconLink.vue'
import { goHome } from './router.ts'
import { useSession } from './session/use-session.ts'

const route = useRoute()
const { error, screen, leaveSession } = useSession()
const inSession = computed(() => route.name === 'session')
const shown = computed(() => {
  if (error.value !== null) return 'error'
  return inSession.value ? screen.value : route.name
})

// A failure is shown in place of the screen it happened on (D43): leaving that screen clears it.
watch(
  () => route.name,
  () => (error.value = null),
)

function leaveError(): void {
  if (inSession.value) leaveSession()
  else error.value = null
}

// The new screen puts a button where the one just tapped was: without this pause, the second
// tap of a double tap would answer the next question unseen (e.g. "Suivant" then "Je ne sais pas").
const SETTLE_MS = 350
const settling = ref(false)
let settleTimer: ReturnType<typeof setTimeout> | undefined
watch(shown, () => {
  clearTimeout(settleTimer)
  settling.value = true
  settleTimer = setTimeout(() => (settling.value = false), SETTLE_MS)
})

/**
 * Each new screen, and each step of a session, names itself (D145): the tab title from its heading,
 * the focus on that heading, or on what the screen marks to read first, unless the screen already
 * put the focus in it. Not on the first screen: the page starts at its top.
 */
watch(
  shown,
  (_now, before) => {
    const main = document.querySelector('main')
    const heading = main?.querySelector<HTMLElement>('[data-screen-heading], h2')
    const name = inSession.value ? 'Session' : heading?.textContent?.trim()
    document.title = name ? `${name} – Tango` : 'Tango'
    if (before === undefined || !heading || main?.contains(document.activeElement)) return
    heading.tabIndex = -1
    heading.focus()
  },
  { flush: 'post' },
)
</script>

<template>
  <!-- Wraps at large text sizes: the icons go below the title, on the right (D84). -->
  <header class="flex flex-wrap items-center justify-between">
    <h1 v-if="inSession" class="my-4 text-2xl font-bold text-accent">Tango</h1>
    <a
      v-else
      href="#/"
      aria-label="Tango, accueil"
      :aria-current="route.name === 'home' ? 'page' : undefined"
      class="flex items-center gap-2 text-accent no-underline"
      @click.prevent="goHome"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="size-5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M3 11l9-8 9 8M5 9v12h14V9" />
        <path d="M10 21v-6h4v6" />
      </svg>
      <h1 class="my-4 text-2xl font-bold">Tango</h1>
    </a>
    <!-- Hidden during a session: Android back leads home, nothing else to reach from a question. -->
    <nav v-if="!inSession" class="ml-auto flex">
      <HeaderIconLink to="search" label="Recherche">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.25 15.25L20 20" />
      </HeaderIconLink>
      <HeaderIconLink to="stats" label="Statistiques">
        <path d="M5 20V10M12 20V4M19 20v-7" />
      </HeaderIconLink>
      <HeaderIconLink to="settings" label="Paramètres">
        <path
          d="M19.34 10.03L21.85 10.26L21.85 13.74L19.34 13.97A7.6 7.6 0 0 1 18.58 15.8L20.19 17.74L17.74 20.19L15.8 18.58A7.6 7.6 0 0 1 13.97 19.34L13.74 21.85L10.26 21.85L10.03 19.34A7.6 7.6 0 0 1 8.2 18.58L6.26 20.19L3.81 17.74L5.42 15.8A7.6 7.6 0 0 1 4.66 13.97L2.15 13.74L2.15 10.26L4.66 10.03A7.6 7.6 0 0 1 5.42 8.2L3.81 6.26L6.26 3.81L8.2 5.42A7.6 7.6 0 0 1 10.03 4.66L10.26 2.15L13.74 2.15L13.97 4.66A7.6 7.6 0 0 1 15.8 5.42L17.74 3.81L20.19 6.26L18.58 8.2A7.6 7.6 0 0 1 19.34 10.03Z"
        />
        <circle cx="12" cy="12" r="3" />
      </HeaderIconLink>
    </nav>
  </header>
  <main
    class="flex flex-1 flex-col gap-4 [&.settling]:animate-fade-in motion-reduce:[&.settling]:animate-none [&.settling_button]:pointer-events-none"
    :class="{ settling }"
  >
    <template v-if="error !== null">
      <p class="my-5 text-center text-xl" role="alert">{{ error }}</p>
      <AppButton type="button" variant="primary" @click="leaveError">Retour à l’accueil</AppButton>
    </template>
    <RouterView v-else />
  </main>
  <footer class="py-4 text-center text-muted">
    <small>
      Données kanji :
      <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC2</a> © EDRDG, utilisé
      conformément à la <a href="https://www.edrdg.org/edrdg/licence.html">licence de l’EDRDG</a>,
      sens français complétés par Tango, licence
      <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
    </small>
  </footer>
</template>
