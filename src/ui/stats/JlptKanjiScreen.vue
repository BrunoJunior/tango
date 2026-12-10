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
  async (character) => {
    item.value = null
    error.value = null
    try {
      item.value = await loadKanjiSheet(character)
      if (!item.value) error.value = `Aucun kanji « ${character} ».`
    } catch (cause) {
      console.error(cause)
      error.value = 'Impossible de lire la fiche du kanji.'
    }
  },
  { immediate: true },
)
</script>

<template>
  <HeaderScreen title="Fiche du kanji">
    <ItemSheet v-if="item" :item="item" />
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
