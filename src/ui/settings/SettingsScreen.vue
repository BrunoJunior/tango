<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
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
import { applyTheme } from '../shared/apply-theme.ts'

/** The number settings by group, each a tile; the theme has its own tile below them (D113). */
const NUMBER_GROUPS: readonly {
  readonly title: string
  readonly keys: readonly (keyof typeof SETTING_BOUNDS)[]
}[] = [
  { title: 'Nouvelles cartes', keys: ['dailyNewKanji', 'dailyNewWords', 'dailyNewFrJp'] },
  { title: 'Révisions', keys: ['maxSessionQuestions', 'targetRetention'] },
]
const ERROR_ID = 'settings-error'

/** The form as typed: an empty or unreadable number input gives back a string. */
const values = ref<Record<keyof Settings, number | string> | null>(null)
const saving = ref(false)
const status = ref<string | null>(null)
const error = ref<string | null>(null)
/** The field the error message is about, marked invalid and focused. */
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
  if (!values.value) return
  status.value = null
  error.value = null
  invalidKey.value = null
  let settings: Settings
  try {
    settings = checkSettings(values.value)
  } catch (cause) {
    if (!(cause instanceof InvalidSettingError)) throw cause
    error.value = `${cause.message}. Rien n’a été enregistré.`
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
      <!-- Floated legend: laid out inside the tile, not over its border. min-w-0: no overflow at 320 px. -->
      <AppTile
        v-for="group in NUMBER_GROUPS"
        :key="group.title"
        as="fieldset"
        class="flex min-w-0 flex-col gap-3"
      >
        <legend class="float-left">
          <h3 class="text-lg font-bold">{{ group.title }}</h3>
        </legend>
        <label v-for="key in group.keys" :key="key">
          {{ SETTING_BOUNDS[key].label }} ({{ SETTING_BOUNDS[key].min }} à
          {{ SETTING_BOUNDS[key].max }}{{ SETTING_BOUNDS[key].unit }})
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
      </AppTile>
      <AppTile as="fieldset" class="flex min-w-0 flex-col">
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
      <AppButton type="submit" variant="primary" :disabled="saving">Enregistrer</AppButton>
    </form>
    <p v-if="status" role="status">{{ status }}</p>
    <p v-if="error" :id="ERROR_ID" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
