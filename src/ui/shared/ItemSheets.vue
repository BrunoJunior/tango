<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { DetailedItem } from '../../application/session.ts'
import AppTile from './AppTile.vue'
import ItemDetail from './ItemDetail.vue'
import PersonalNoteTile from './PersonalNoteTile.vue'
import SheetStrip from './SheetStrip.vue'
import { STATUS_LABELS } from './status-labels.ts'

/**
 * Sheets of items with their status and an editable personal note: the search results (D120), the
 * new items of the day (D128) and the personal list (D131). The `actions` slot adds buttons below
 * the note, with a way to save a note typed but not saved first.
 */
defineProps<{ items: readonly DetailedItem[]; label: string }>()
const emit = defineEmits<{ saved: [cardKey: string, text: string] }>()
defineSlots<{
  actions?(props: { item: DetailedItem; saveNote: () => Promise<boolean> }): unknown
}>()

const strip = useTemplateRef('strip')
defineExpose({ focusStrip: () => strip.value?.focus() })

type NoteTile = InstanceType<typeof PersonalNoteTile>
/** The note tile of each sheet, by card key. */
const noteTiles = new Map<string, NoteTile>()

function keepNoteTile(cardKey: string, tile: unknown): void {
  if (tile) noteTiles.set(cardKey, tile as NoteTile)
  else noteTiles.delete(cardKey)
}

// « Précédent » and « Suivant » save a note typed but not saved, as « Suivant » on the correction
// (D115, D120); a refused note keeps its sheet in view.
async function saveNoteBeforeLeaving(item: DetailedItem): Promise<boolean> {
  return (await noteTiles.get(item.cardKey)?.saveUnsaved()) ?? true
}
</script>

<template>
  <SheetStrip
    v-slot="{ item }"
    ref="strip"
    :items="items"
    :label="label"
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
        @saved="emit('saved', item.cardKey, $event)"
      />
      <slot name="actions" :item="item" :save-note="() => saveNoteBeforeLeaving(item)" />
    </div>
  </SheetStrip>
</template>
