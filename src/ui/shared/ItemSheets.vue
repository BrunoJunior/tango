<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { DetailedItem } from '../../application/session.ts'
import ItemSheet from './ItemSheet.vue'
import SheetStrip from './SheetStrip.vue'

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

type Sheet = InstanceType<typeof ItemSheet>
/** Each sheet drawn, by card key. */
const sheets = new Map<string, Sheet>()

function keepSheet(cardKey: string, sheet: unknown): void {
  if (sheet) sheets.set(cardKey, sheet as Sheet)
  else sheets.delete(cardKey)
}

// « Précédent » and « Suivant » save a note typed but not saved, as « Suivant » on the correction
// (D115, D120); a refused note keeps its sheet in view.
async function saveNoteBeforeLeaving(item: DetailedItem): Promise<boolean> {
  return (await sheets.get(item.cardKey)?.saveNote()) ?? true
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
    <ItemSheet
      :ref="(sheet) => keepSheet(item.cardKey, sheet)"
      :item="item"
      @saved="emit('saved', item.cardKey, $event)"
    >
      <template #actions>
        <slot name="actions" :item="item" :save-note="() => saveNoteBeforeLeaving(item)" />
      </template>
    </ItemSheet>
  </SheetStrip>
</template>
