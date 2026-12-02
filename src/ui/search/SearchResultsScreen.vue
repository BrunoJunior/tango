<script setup lang="ts">
import { computed } from 'vue'
import type { FoundItem } from '../../application/search.ts'
import AppTile from '../shared/AppTile.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemDetail from '../shared/ItemDetail.vue'
import PersonalNoteTile from '../shared/PersonalNoteTile.vue'
import SheetStrip from '../shared/SheetStrip.vue'
import { STATUS_LABELS } from '../shared/status-labels.ts'
import { useSearch } from './use-search.ts'

const { searched, found } = useSearch()
/** Never null here: the route guard leads back to the field without results (D120). */
const results = computed(() => found.value ?? { items: [], total: 0 })

type NoteTile = InstanceType<typeof PersonalNoteTile>
/** The note tile of each sheet, by card key. */
const noteTiles = new Map<string, NoteTile>()

function keepNoteTile(cardKey: string, tile: unknown): void {
  if (tile) noteTiles.set(cardKey, tile as NoteTile)
  else noteTiles.delete(cardKey)
}

// « Précédent » and « Suivant » save a note typed but not saved, as « Suivant » on the correction
// (D115, D120); a refused note keeps its sheet in view.
async function saveNoteBeforeLeaving(item: FoundItem): Promise<boolean> {
  return (await noteTiles.get(item.cardKey)?.saveUnsaved()) ?? true
}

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
  <HeaderScreen :title="`Résultats pour « ${searched} »`">
    <p v-if="results.total > results.items.length">
      {{ results.items.length }} premiers résultats sur {{ results.total }}
    </p>
    <SheetStrip
      v-slot="{ item }"
      :items="results.items"
      label="Résultats, du plus proche au moins proche"
      :before-leave="saveNoteBeforeLeaving"
    >
      <div class="flex flex-col gap-4">
        <!-- The tile is the item itself: its ribbon sits in the tile's corner (D98). -->
        <AppTile
          :as="ItemDetail"
          :item="item"
          heading="h3"
          :hide-personal-note="true"
          class="px-3 py-4"
        >
          <dt>Statut</dt>
          <dd>{{ STATUS_LABELS[item.status] }}</dd>
        </AppTile>
        <PersonalNoteTile
          :ref="(tile) => keepNoteTile(item.cardKey, tile)"
          :card-key="item.cardKey"
          :personal-note="item.personalNote"
          @saved="onSaved(item.cardKey, $event)"
        />
      </div>
    </SheetStrip>
  </HeaderScreen>
</template>
