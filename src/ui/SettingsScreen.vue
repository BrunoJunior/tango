<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  checkSettings,
  loadSettings,
  saveSettings,
  SETTING_BOUNDS,
  type Settings,
} from '../application/settings.ts'

const KEYS = Object.keys(SETTING_BOUNDS) as (keyof Settings)[]

/** The form as typed: an empty or unreadable number input gives back a string. */
const values = ref<Record<keyof Settings, number | string> | null>(null)
const saving = ref(false)
const status = ref<string | null>(null)
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    values.value = { ...(await loadSettings()) }
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les paramètres.'
  }
})

// Leaving before saving drops the changes; leaving while saving only loses the message (D92).
async function onSave(): Promise<void> {
  if (!values.value) return
  status.value = null
  error.value = null
  let settings: Settings
  try {
    settings = checkSettings(values.value)
  } catch (cause) {
    error.value = `${(cause as Error).message}. Rien n’a été enregistré.`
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
  <!-- novalidate: the French message of checkSettings, not the browser's, explains a refusal. -->
  <form v-if="values" class="settings" novalidate @submit.prevent="onSave">
    <label v-for="key in KEYS" :key="key">
      {{ SETTING_BOUNDS[key].label }} ({{ SETTING_BOUNDS[key].min }} à
      {{ SETTING_BOUNDS[key].max }})
      <input
        v-model.number="values[key]"
        type="number"
        inputmode="numeric"
        step="1"
        :min="SETTING_BOUNDS[key].min"
        :max="SETTING_BOUNDS[key].max"
        required
      />
    </label>
    <button type="submit" class="primary" :disabled="saving">Enregistrer</button>
  </form>
  <p v-if="status" role="status">{{ status }}</p>
  <p v-if="error" role="alert">{{ error }}</p>
</template>
