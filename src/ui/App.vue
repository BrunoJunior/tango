<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { goHome } from './router.ts'
import { useSession } from './use-session.ts'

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
</script>

<template>
  <header>
    <h1 v-if="inSession">Tango</h1>
    <a
      v-else
      href="#/"
      aria-label="Tango, accueil"
      :aria-current="route.name === 'home' ? 'page' : undefined"
      @click.prevent="goHome"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11l9-8 9 8M5 9v12h14V9" />
        <path d="M10 21v-6h4v6" />
      </svg>
      <h1>Tango</h1>
    </a>
    <!-- Hidden during a session: Android back leads home, nothing else to reach from a question. -->
    <!-- Replace away from home: at most one screen above home, so back always leads home (D82). -->
    <nav v-if="!inSession">
      <RouterLink :to="{ name: 'backup' }" :replace="route.name !== 'home'" aria-label="Sauvegarde">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 4h12l4 4v12H4z" />
          <path d="M8 4v5h7V4M7 20v-6h10v6" />
        </svg>
      </RouterLink>
      <RouterLink
        :to="{ name: 'settings' }"
        :replace="route.name !== 'home'"
        aria-label="Paramètres"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M19.34 10.03L21.85 10.26L21.85 13.74L19.34 13.97A7.6 7.6 0 0 1 18.58 15.8L20.19 17.74L17.74 20.19L15.8 18.58A7.6 7.6 0 0 1 13.97 19.34L13.74 21.85L10.26 21.85L10.03 19.34A7.6 7.6 0 0 1 8.2 18.58L6.26 20.19L3.81 17.74L5.42 15.8A7.6 7.6 0 0 1 4.66 13.97L2.15 13.74L2.15 10.26L4.66 10.03A7.6 7.6 0 0 1 5.42 8.2L3.81 6.26L6.26 3.81L8.2 5.42A7.6 7.6 0 0 1 10.03 4.66L10.26 2.15L13.74 2.15L13.97 4.66A7.6 7.6 0 0 1 15.8 5.42L17.74 3.81L20.19 6.26L18.58 8.2A7.6 7.6 0 0 1 19.34 10.03Z"
          />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </RouterLink>
    </nav>
  </header>
  <main :class="{ settling }">
    <template v-if="error !== null">
      <p class="message" role="alert">{{ error }}</p>
      <button type="button" class="primary" @click="leaveError">Retour à l’accueil</button>
    </template>
    <RouterView v-else />
  </main>
  <footer>
    <small>
      Données kanji :
      <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC2</a> © EDRDG, utilisé
      conformément à la <a href="https://www.edrdg.org/edrdg/licence.html">licence de l’EDRDG</a>,
      sens français complétés par Tango, licence
      <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
    </small>
  </footer>
</template>

<style>
:root {
  --accent: #1e3a5f;
  --border: #c5ccd6;
  --error: #a3261b;
  --muted: #5b6573;
  color-scheme: light;
  color: #1a1a1a;
  background: #fff;
  font-family: system-ui, sans-serif;
  line-height: 1.4;
}

body {
  margin: 0;
}

#app {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 32rem;
  margin: 0 auto;
  padding: 0 1rem;
  box-sizing: border-box;
}

[lang='ja'] {
  font-family:
    'Noto Sans CJK JP', 'Noto Sans JP', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic',
    Meiryo, sans-serif;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h1 {
  margin: 1rem 0;
  font-size: 1.5rem;
  color: var(--accent);
}

nav {
  display: flex;
  gap: 0.25rem;
}

nav a {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 0.5rem;
  color: var(--accent);
}

nav a[aria-current='page'] {
  background: #e3e9f1;
}

header > a {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--accent);
  text-decoration: none;
}

header > a svg {
  width: 1.25rem;
  height: 1.25rem;
}

nav svg {
  width: 1.75rem;
  height: 1.75rem;
}

header svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linejoin: round;
}

.title {
  margin: 0;
  font-size: 1.25rem;
  color: var(--accent);
}

main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

main.settling button {
  pointer-events: none;
}

footer {
  padding: 1rem 0;
  color: var(--muted);
  text-align: center;
}

button {
  min-height: 3.25rem;
  padding: 0.5rem 1rem;
  border: 2px solid var(--accent);
  border-radius: 0.5rem;
  background: #fff;
  color: var(--accent);
  font: inherit;
  font-size: 1.125rem;
  font-weight: 600;
}

button.primary {
  background: var(--accent);
  color: #fff;
}

button:disabled {
  opacity: 0.5;
}

input {
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 3rem;
  margin-top: 0.25rem;
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--border);
  border-radius: 0.5rem;
  font: inherit;
  font-size: 1.125rem;
}

.progress {
  margin: 0;
  color: var(--muted);
  text-align: right;
}

.kanji {
  margin: 0;
  font-size: clamp(6rem, 40vw, 10rem);
  font-weight: 400;
  line-height: 1.2;
  text-align: center;
}

.word {
  margin: 0;
  font-size: clamp(2.5rem, 12vw, 4rem);
  font-weight: 400;
  line-height: 1.6;
  text-align: center;
}

.reading,
.category {
  margin: 0;
  text-align: center;
}

.reading {
  font-size: 1.5rem;
}

.category {
  color: var(--muted);
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  margin-top: auto;
  padding-bottom: 0.5rem;
}

.actions > :only-child {
  grid-column: 1 / -1;
}

.actions.three {
  grid-template-columns: repeat(3, 1fr);
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: auto;
  padding-bottom: 0.5rem;
}

.choices button {
  font-weight: 500;
}

.verdict {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  text-align: center;
}

.verdict.right {
  color: #1b6e3a;
}

.verdict.wrong {
  color: var(--error);
}

.correction {
  display: grid;
  grid-template-columns: max-content 1fr;
  align-items: baseline;
  gap: 0.5rem 1rem;
  margin: 0;
  font-size: 1.125rem;
}

.correction dt {
  color: var(--muted);
}

.correction dd {
  margin: 0;
}

/* A reading never splits across lines: う（まれる）, not う（まれ / る）. The line breaks after 、. */
.kanji-reading {
  white-space: nowrap;
}

.message {
  font-size: 1.25rem;
  text-align: center;
}

.score {
  margin: 0;
  font-size: 2rem;
  font-weight: 600;
  color: var(--accent);
  text-align: center;
}

/* Content of a header screen, at the top under its title (D93); a form inside reuses it. */
.panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.panel p {
  margin: 0;
}

.panel input[type='file'] {
  border-style: dashed;
}

.panel [role='alert'] {
  color: var(--error);
}

/* Offset: the browser's focus ring would otherwise hide the error border of the focused field. */
.panel [aria-invalid='true'] {
  border-color: var(--error);
  outline-offset: 2px;
}

.notes h3,
.particle-note h3 {
  margin: 0;
  font-size: 1.125rem;
  color: var(--muted);
}

.particle-note p {
  margin: 0.25rem 0 0;
}

.notes ul,
.particle-note ul {
  margin: 0.25rem 0 0;
  padding-left: 1.25rem;
}
</style>
