<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  checkSettings,
  InvalidSettingError,
  loadSettings,
  saveSettings,
  SETTING_BOUNDS,
  THEME_LABELS,
  type Settings,
} from '../../application/settings.ts'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import TileChevron from '../shared/TileChevron.vue'
import { applyTheme } from '../shared/apply-theme.ts'
import { subScreenState } from '../router.ts'

type NumberKey = keyof typeof SETTING_BOUNDS
/** Its title gives the bounds its quotas share: its fields leave them out (D118). */
const NEW_ITEMS = 'Nouveautés par jour'
const { min: NEW_ITEMS_MIN, max: NEW_ITEMS_MAX } = SETTING_BOUNDS.dailyNewKanji
/** Tile titles of the number settings, in screen order; the theme has its own tile below (D113). */
const GROUPS = [NEW_ITEMS, 'Révisions'] as const
/** The tile of each number setting: a new setting does not compile until it has one. */
const GROUP_OF: Readonly<Record<NumberKey, (typeof GROUPS)[number]>> = {
  dailyNewKanji: NEW_ITEMS,
  dailyNewWords: NEW_ITEMS,
  dailyNewFrJp: NEW_ITEMS,
  dailyNewReading: NEW_ITEMS,
  maxSessionQuestions: 'Révisions',
  dailyMaxReviews: 'Révisions',
  targetRetention: 'Révisions',
}
/** The number settings of a tile, in the order of `SETTING_BOUNDS`. */
const keysOf = (title: (typeof GROUPS)[number]) =>
  (Object.keys(SETTING_BOUNDS) as NumberKey[]).filter((key) => GROUP_OF[key] === title)
const ERROR_ID = 'settings-error'
// Tells which build the phone runs: the service worker may keep an old one (D136).
const BUILD_SHA = __BUILD_SHA__
// Read when Settings shows: its own history entry, under the backup screen (D84, D98).
const subScreen = subScreenState()

/** The form as typed: an empty or unreadable number input gives back a string. */
const values = ref<Record<keyof Settings, number | string> | null>(null)
const saving = ref(false)
const status = ref<string | null>(null)
const error = ref<string | null>(null)
/**
 * The refused number field the error message sits under; none for a read or write failure, nor
 * for the theme, which has no field of its own (D92).
 */
const errorKey = ref<NumberKey | null>(null)
/** The refused field: marked invalid until the next input, focused on refusal. */
const invalidKey = ref<keyof Settings | null>(null)

onMounted(async () => {
  try {
    values.value = { ...(await loadSettings()) }
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les paramètres.'
  }
})

// A confirmation left on screen would claim the new input is saved too (no leave guard, D92).
function onInput(): void {
  status.value = null
  invalidKey.value = null
}

// Leaving before saving drops the changes; leaving while saving only loses the message (D92).
async function onSave(): Promise<void> {
  if (!values.value || saving.value) return
  status.value = null
  error.value = null
  errorKey.value = null
  invalidKey.value = null
  // Drawn empty first: the same refusal twice in a row is announced again (D145).
  await nextTick()
  let settings: Settings
  try {
    settings = checkSettings(values.value)
  } catch (cause) {
    if (!(cause instanceof InvalidSettingError)) throw cause
    error.value = `${cause.message}. Rien n’a été enregistré.`
    errorKey.value = cause.key === 'theme' ? null : cause.key
    invalidKey.value = cause.key
    await nextTick()
    document.getElementById(cause.key)?.focus()
    return
  }
  saving.value = true
  try {
    await saveSettings(settings)
    applyTheme(settings.theme)
    status.value = 'Paramètres enregistrés.'
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible d’enregistrer les paramètres.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <HeaderScreen title="Paramètres">
    <!-- novalidate: the French message of checkSettings, not the browser's, explains a refusal. -->
    <!-- Same column as the HeaderScreen block around it (D93). -->
    <form
      v-if="values"
      class="flex flex-col gap-3"
      novalidate
      @input="onInput"
      @submit.prevent="onSave"
    >
      <!-- A fieldset per group (D113): its legend names the group, its h3 lists it with the headings. -->
      <!-- Floated legend: laid out inside the tile, not over its border. -->
      <AppTile v-for="title in GROUPS" :key="title" as="fieldset" class="flex flex-col gap-3">
        <legend class="float-left">
          <h3 class="text-lg font-bold">
            {{ title }}
            <span v-if="title === NEW_ITEMS" class="whitespace-nowrap"
              >({{ NEW_ITEMS_MIN }} à {{ NEW_ITEMS_MAX }})</span
            >
          </h3>
        </legend>
        <template v-for="key in keysOf(title)" :key="key">
          <label>
            {{ SETTING_BOUNDS[key].label }}
            <!-- Bounds kept on one line at 320 px. -->
            <span v-if="GROUP_OF[key] !== NEW_ITEMS" class="whitespace-nowrap"
              >({{ SETTING_BOUNDS[key].min }} à {{ SETTING_BOUNDS[key].max
              }}{{ SETTING_BOUNDS[key].unit }})</span
            >
            <!-- Offset: the focus ring would otherwise hide the error border of the focused field. -->
            <input
              :id="key"
              v-model.number="values[key]"
              type="number"
              inputmode="numeric"
              step="1"
              :min="SETTING_BOUNDS[key].min"
              :max="SETTING_BOUNDS[key].max"
              required
              class="aria-invalid:border-error aria-invalid:outline-offset-2"
              :aria-invalid="invalidKey === key ? 'true' : undefined"
              :aria-describedby="invalidKey === key ? ERROR_ID : undefined"
            />
          </label>
          <!-- Under its field, not in the label: the message is the field's description, not
               part of its name. Below « Enregistrer », it is off screen on a phone (D92). -->
          <p v-if="error && errorKey === key" :id="ERROR_ID" role="alert" class="text-error">
            {{ error }}
          </p>
        </template>
      </AppTile>
      <AppTile as="fieldset" class="flex flex-col">
        <legend class="float-left">
          <h3 class="text-lg font-bold">Thème</h3>
        </legend>
        <label
          v-for="(label, theme) in THEME_LABELS"
          :key="theme"
          class="flex min-h-12 items-center gap-3"
        >
          <input
            v-model="values.theme"
            type="radio"
            name="theme"
            :value="theme"
            class="size-5 accent-accent"
          />
          {{ label }}
        </label>
      </AppTile>
      <!-- Not disabled while saving: the focus would fall back to the page (D145). -->
      <AppButton type="submit" variant="primary" :aria-disabled="saving">Enregistrer</AppButton>
    </form>
    <p role="status" class="empty:sr-only">{{ status }}</p>
    <p v-if="error && !errorKey" :id="ERROR_ID" role="alert" class="text-error">{{ error }}</p>
    <!-- Last: a screen opened now and then, pushed above Settings (D84). -->
    <section aria-labelledby="backup">
      <AppTile
        :as="RouterLink"
        :to="{ name: 'backup', state: subScreen }"
        class="flex items-center gap-3 text-ink no-underline"
      >
        <div class="flex-1">
          <h3 id="backup" class="text-lg font-bold">Sauvegarde</h3>
          <p>Exporter ou restaurer une sauvegarde.</p>
        </div>
        <TileChevron />
      </AppTile>
    </section>
    <p class="text-center text-muted">Version {{ BUILD_SHA }}</p>
  </HeaderScreen>
</template>
