<script setup lang="ts">
import { ref, watch } from 'vue'
import type { DetailedItem } from '../../application/session.ts'
import { loadKanjiSheet } from '../../application/stats.ts'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemSheet from '../shared/ItemSheet.vue'

/** The sheet of a kanji of the JLPT grid, alone (D133). */
const props = defineProps<{ character: string }>()

const item = ref<DetailedItem | null>(null)
const error = ref<string | null>(null)

// Watched: an address typed for another kanji keeps this screen, only its character changes.
watch(
  () => props.character,
  async (character, _before, onCleanup) => {
    // A response for a character already left must not overwrite the sheet in view.
    let stale = false
    onCleanup(() => (stale = true))
    item.value = null
    error.value = null
    try {
      const sheet = await loadKanjiSheet(character)
      if (stale) return
      item.value = sheet
      if (!sheet) error.value = `Aucun kanji « ${character} ».`
    } catch (cause) {
      if (stale) return
      console.error(cause)
      error.value = 'Impossible de lire la fiche du kanji.'
    }
  },
  { immediate: true },
)
</script>

<template>
  <HeaderScreen title="Fiche du kanji">
    <!-- Keyed: a note being typed never carries over to another kanji. -->
    <ItemSheet v-if="item" :key="item.cardKey" :item="item" />
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
