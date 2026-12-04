<script setup lang="ts">
import { computed } from 'vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemSheets from '../shared/ItemSheets.vue'
import { useSearch } from './use-search.ts'

const { searched, found } = useSearch()
/** Never null here: the route guard leads back to the field without results (D120). */
const results = computed(() => found.value ?? { items: [], total: 0 })

// Kept in the found sheets: back to the field then forward shows the note as saved.
function onSaved(cardKey: string, text: string): void {
  const items = results.value.items.map((item) =>
    item.cardKey === cardKey ? { ...item, personalNote: text } : item,
  )
  found.value = { ...results.value, items }
}
</script>

<template>
  <!-- Non-breaking spaces: a guillemet never ends or starts a line alone. -->
  <HeaderScreen :title="`Résultats pour « ${searched} »`">
    <p v-if="results.total > results.items.length">
      {{ results.items.length }} premiers résultats sur {{ results.total }}
    </p>
    <ItemSheets
      :items="results.items"
      label="Résultats, du plus proche au moins proche"
      @saved="onSaved"
    />
  </HeaderScreen>
</template>
