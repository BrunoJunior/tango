<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { loadNewItemsToday, type DetailedItem } from '../../application/session.ts'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemSheets from '../shared/ItemSheets.vue'

/** The new items of the day, in priority order (D128); null until read. */
const items = ref<readonly DetailedItem[] | null>(null)
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    items.value = await loadNewItemsToday(new Date())
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire les nouvelles cartes.'
  }
})

function onSaved(cardKey: string, text: string): void {
  items.value =
    items.value?.map((item) =>
      item.cardKey === cardKey ? { ...item, personalNote: text } : item,
    ) ?? null
}
</script>

<template>
  <HeaderScreen title="Nouvelles cartes du jour">
    <ItemSheets
      v-if="items && items.length > 0"
      :items="items"
      label="Nouvelles cartes, dans l’ordre de priorité"
      @saved="onSaved"
    />
    <p v-else-if="items">Pas de nouveauté aujourd’hui, reviens demain !</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
