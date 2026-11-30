<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import {
  checkSettings,
  InvalidSettingError,
  loadSettings,
  saveSettings,
  SETTING_BOUNDS,
  type Settings,
} from '../application/settings.ts'

const KEYS = Object.keys(SETTING_BOUNDS) as (keyof Settings)[]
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
  <h2 class="title">Paramètres</h2>
  <section class="panel">
    <!-- novalidate: the French message of checkSettings, not the browser's, explains a refusal. -->
    <form v-if="values" class="panel" novalidate @input="onInput" @submit.prevent="onSave">
      <label v-for="key in KEYS" :key="key">
        {{ SETTING_BOUNDS[key].label }} ({{ SETTING_BOUNDS[key].min }} à {{ SETTING_BOUNDS[key].max
        }}{{ SETTING_BOUNDS[key].unit }})
        <input
          :id="key"
          v-model.number="values[key]"
          type="number"
          inputmode="numeric"
          step="1"
          :min="SETTING_BOUNDS[key].min"
          :max="SETTING_BOUNDS[key].max"
          required
          :aria-invalid="invalidKey === key ? 'true' : undefined"
          :aria-describedby="invalidKey === key ? ERROR_ID : undefined"
        />
      </label>
      <button type="submit" class="primary" :disabled="saving">Enregistrer</button>
    </form>
    <p v-if="status" role="status">{{ status }}</p>
    <p v-if="error" :id="ERROR_ID" role="alert">{{ error }}</p>
  </section>
</template>
