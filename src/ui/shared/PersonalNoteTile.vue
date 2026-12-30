<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import { NOTE_MAX_LENGTH, personalNoteText, savePersonalNote } from '../../application/session.ts'
import AppButton from './AppButton.vue'
import AppTile from './AppTile.vue'

/**
 * The personal note of a card, editable in a folding tile (D115): on the correction and on a sheet
 * of the search (D120). `disabled` holds the save button while the screen is busy.
 */
const props = defineProps<{ cardKey: string; personalNote: string; disabled?: boolean }>()
const emit = defineEmits<{ saved: [text: string] }>()

// Unique: the search shows one tile per sheet.
const fieldId = useId()
const errorId = useId()
/** The personal note as typed (D115). */
const note = ref(props.personalNote)
/** The personal note as stored: the field differs from it until saved. */
const savedNote = ref(props.personalNote)
const saving = ref(false)
const status = ref<string | null>(null)
const error = ref<string | null>(null)
/** The typed note was refused: the field is marked and focused (D92). */
const refused = ref(false)
// Read once: a sheet's note updated on save must not fold the tile over « Note supprimée. ».
const openAtMount = props.personalNote !== ''

// A confirmation or a mark left on screen would be about a text no longer there (D92).
function onInput(): void {
  status.value = null
  refused.value = false
}

/**
 * Saves the personal note without leaving the screen. On failure, the typed text stays in the
 * field. Tells whether it was saved.
 */
async function save(): Promise<boolean> {
  status.value = null
  error.value = null
  refused.value = false
  const typedNote = note.value
  // Drawn empty first: the same refusal twice in a row is announced again (D145).
  await nextTick()
  let text: string
  try {
    text = personalNoteText(typedNote)
  } catch (cause) {
    error.value = `${(cause as Error).message}. Rien n’a été enregistré.`
    refused.value = true
    await nextTick()
    document.getElementById(fieldId)?.focus()
    return false
  }
  saving.value = true
  try {
    await savePersonalNote(props.cardKey, text)
    // Typed on during the write: the newer text stays, unsaved.
    if (note.value === typedNote) note.value = text
    savedNote.value = text
    status.value = text ? 'Note enregistrée.' : 'Note supprimée.'
    emit('saved', text)
    return true
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible d’enregistrer la note.'
    return false
  } finally {
    saving.value = false
  }
}

/**
 * Saves a note typed but not saved, before the correction is left: dropped, it would be lost
 * silently. Trimmed on both sides: an untouched restored note is never rewritten, nor refused when
 * too long. Tells whether the screen may be left.
 */
async function saveUnsaved(): Promise<boolean> {
  return note.value.trim() === savedNote.value.trim() || (await save())
}

// Not disabled while busy, which would drop the focus: held here instead (D145).
function onSubmit(): void {
  if (!props.disabled && !saving.value) void save()
}

defineExpose({ saving, saveUnsaved })
</script>

<template>
  <!-- Closed without a note: the buttons below stay in view (D115). Its open state is the
       learner's from then on. -->
  <AppTile as="details" :open="openAtMount">
    <!-- The whole tile is the tap target while closed. -->
    <summary class="-m-4 cursor-pointer rounded-tile p-4 font-semibold text-accent">
      {{ savedNote ? 'Modifier la note' : 'Ajouter une note' }}
    </summary>
    <!-- novalidate: the French message of personalNoteText, not the browser's, explains a refusal. -->
    <form class="mt-3 flex flex-col gap-3" novalidate @submit.prevent="onSubmit">
      <label>
        Ta note
        <!-- Kept whole on its line; wraps only when wider than the line (large text sizes). -->
        <span class="inline-block">({{ NOTE_MAX_LENGTH }} caractères au plus)</span>
        <!-- Grows with the note: a scrolled field would hide its first lines. Offset: the focus
             ring would otherwise hide the error border of the refused field. -->
        <textarea
          :id="fieldId"
          v-model="note"
          :maxlength="NOTE_MAX_LENGTH"
          class="min-h-24 resize-none field-sizing-content aria-invalid:border-error aria-invalid:outline-offset-2"
          :aria-invalid="refused ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          @input="onInput"
        />
      </label>
      <AppButton type="submit" :aria-disabled="disabled || saving">Enregistrer la note</AppButton>
      <p role="status" class="empty:sr-only">{{ status }}</p>
      <p v-if="error" :id="errorId" role="alert" class="text-error">{{ error }}</p>
    </form>
  </AppTile>
</template>
