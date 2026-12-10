<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { DetailedItem } from '../../application/session.ts'
import AppTile from './AppTile.vue'
import ItemDetail from './ItemDetail.vue'
import PersonalNoteTile from './PersonalNoteTile.vue'
import { STATUS_LABELS } from './status-labels.ts'

/**
 * The sheet of an item: its detail with its status, then its editable personal note (D120). The
 * `actions` slot adds buttons below the note.
 */
defineProps<{ item: DetailedItem }>()
const emit = defineEmits<{ saved: [text: string] }>()
defineSlots<{ actions?(): unknown }>()

const noteTile = useTemplateRef('noteTile')

/** Saves a note typed but not saved; false when it is refused. */
async function saveNote(): Promise<boolean> {
  return (await noteTile.value?.saveUnsaved()) ?? true
}
defineExpose({ saveNote })
</script>

<template>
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
      ref="noteTile"
      :card-key="item.cardKey"
      :personal-note="item.personalNote"
      @saved="emit('saved', $event)"
    />
    <slot name="actions" />
  </div>
</template>
