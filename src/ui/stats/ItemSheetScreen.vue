<script setup lang="ts">
import { ref, watch } from 'vue'
import type { DetailedItem } from '../../application/session.ts'
import { loadItemSheet } from '../../application/stats.ts'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemSheet from '../shared/ItemSheet.vue'

/** The sheet of an item of the JLPT grid (D133) or of a facet grid (#167), alone. */
const props = defineProps<{ cardKey: string; title: string }>()

const item = ref<DetailedItem | null>(null)
const error = ref<string | null>(null)

// Watched: an address typed for another item keeps this screen, only its card key changes.
watch(
  () => props.cardKey,
  async (cardKey, _before, onCleanup) => {
    // A response for an item already left must not overwrite the sheet in view.
    let stale = false
    onCleanup(() => (stale = true))
    item.value = null
    error.value = null
    try {
      const sheet = await loadItemSheet(cardKey)
      if (stale) return
      item.value = sheet
      if (!sheet) error.value = 'Aucun élément à cette adresse.'
    } catch (cause) {
      if (stale) return
      console.error(cause)
      error.value = 'Impossible de lire la fiche.'
    }
  },
  { immediate: true },
)
</script>

<template>
  <HeaderScreen :title="title">
    <!-- Keyed: a note being typed never carries over to another item. -->
    <ItemSheet v-if="item" :key="item.cardKey" :item="item" />
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
