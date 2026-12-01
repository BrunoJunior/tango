<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  NOTE_MAX_LENGTH,
  personalNoteText,
  savePersonalNote,
  type Claim,
  type QuizItem,
} from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import ItemDetail from '../shared/ItemDetail.vue'

const props = defineProps<{
  item: QuizItem
  claim: Claim
  typedAnswer: string
  /** The choice picked after "Pas sûr", else null. */
  chosen: string | null
  /** The typed answer was found right on "Je sais" (D100). */
  matched: boolean
  busy: boolean
}>()
const emit = defineEmits<{ checked: [wasRight: boolean]; next: [] }>()

const typed = computed(() => props.typedAnswer.trim())
/**
 * Asked from French to Japanese, or the reading: the answer, typed or chosen, is Japanese (D101,
 * D117).
 */
const answerLang = computed(() =>
  props.item.kind === 'word' && props.item.facet !== 'jp_fr' ? 'ja' : undefined,
)
/** Right or wrong once known without self-assessment: a choice, or a matched typed answer. */
const verdict = computed(() => {
  if (props.chosen !== null) return props.chosen === props.item.multipleChoice.answer
  return props.matched ? true : null
})

const NOTE_FIELD_ID = 'card-note'
const NOTE_ERROR_ID = 'note-error'
/** The personal note as typed (D115). */
const note = ref(props.item.personalNote)
/** The personal note as stored: the field differs from it until saved. */
const savedNote = ref(props.item.personalNote)
const savingNote = ref(false)
const noteStatus = ref<string | null>(null)
const noteError = ref<string | null>(null)
/** The typed note was refused: the field is marked and focused (D92). */
const noteRefused = ref(false)

// A confirmation or a mark left on screen would be about a text no longer there (D92).
function onNoteInput(): void {
  noteStatus.value = null
  noteRefused.value = false
}

/**
 * Saves the personal note without leaving the correction; the answer is already saved, or saved
 * after it (D42). On failure, the typed text stays in the field. Tells whether it was saved.
 */
async function saveNote(): Promise<boolean> {
  noteStatus.value = null
  noteError.value = null
  noteRefused.value = false
  const typedNote = note.value
  let text: string
  try {
    text = personalNoteText(typedNote)
  } catch (cause) {
    noteError.value = `${(cause as Error).message}. Rien n’a été enregistré.`
    noteRefused.value = true
    await nextTick()
    document.getElementById(NOTE_FIELD_ID)?.focus()
    return false
  }
  savingNote.value = true
  try {
    await savePersonalNote(props.item.cardKey, text)
    // Typed on during the write: the newer text stays, unsaved.
    if (note.value === typedNote) note.value = text
    savedNote.value = text
    noteStatus.value = text ? 'Note enregistrée.' : 'Note supprimée.'
    return true
  } catch (cause) {
    console.error(cause)
    noteError.value = 'Impossible d’enregistrer la note.'
    return false
  } finally {
    savingNote.value = false
  }
}

// Leaving the correction saves a note typed but not saved: dropped, it would be lost silently.
// Trimmed on both sides: an untouched restored note is never rewritten, nor refused when too long.
async function leave(action: () => void): Promise<void> {
  if (note.value.trim() === savedNote.value.trim() || (await saveNote())) action()
}
</script>

<template>
  <p
    v-if="verdict !== null"
    class="text-center text-xl font-semibold"
    :class="verdict ? 'text-success' : 'text-error'"
    role="status"
  >
    {{ verdict ? 'Bonne réponse !' : 'Mauvaise réponse.' }}
  </p>
  <!-- The same tile as a most failed item (D106). -->
  <AppTile :as="ItemDetail" :item="item" :hide-personal-note="true" class="px-3 py-4">
    <template v-if="chosen !== null">
      <dt>Ton choix</dt>
      <dd :lang="answerLang">{{ chosen }}</dd>
    </template>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd :lang="answerLang">{{ typed }}</dd>
    </template>
  </AppTile>
  <!-- Closed without a note: the buttons below stay in view (D115). Its open state is the
       learner's from then on. -->
  <AppTile as="details" :open="item.personalNote !== ''">
    <!-- The whole tile is the tap target while closed. -->
    <summary class="-m-4 cursor-pointer rounded-tile p-4 font-semibold text-accent">
      {{ savedNote ? 'Modifier la note' : 'Ajouter une note' }}
    </summary>
    <!-- novalidate: the French message of personalNoteText, not the browser's, explains a refusal. -->
    <form class="mt-3 flex flex-col gap-3" novalidate @submit.prevent="saveNote">
      <label>
        Ta note
        <span class="whitespace-nowrap">({{ NOTE_MAX_LENGTH }} caractères au plus)</span>
        <!-- Grows with the note: a scrolled field would hide its first lines. Offset: the focus
             ring would otherwise hide the error border of the refused field. -->
        <textarea
          :id="NOTE_FIELD_ID"
          v-model="note"
          :maxlength="NOTE_MAX_LENGTH"
          class="min-h-24 resize-none field-sizing-content aria-invalid:border-error aria-invalid:outline-offset-2"
          :aria-invalid="noteRefused ? 'true' : undefined"
          :aria-describedby="noteError ? NOTE_ERROR_ID : undefined"
          @input="onNoteInput"
        />
      </label>
      <AppButton type="submit" :disabled="busy || savingNote">Enregistrer la note</AppButton>
      <p v-if="noteStatus" role="status">{{ noteStatus }}</p>
      <p v-if="noteError" :id="NOTE_ERROR_ID" role="alert" class="text-error">{{ noteError }}</p>
    </form>
  </AppTile>
  <div class="mt-auto grid grid-cols-2 gap-3 pb-2">
    <template v-if="claim === 'know' && !matched">
      <AppButton
        type="button"
        variant="primary"
        :disabled="busy || savingNote"
        @click="leave(() => emit('checked', true))"
      >
        J'avais juste
      </AppButton>
      <AppButton
        type="button"
        :disabled="busy || savingNote"
        @click="leave(() => emit('checked', false))"
      >
        J'avais faux
      </AppButton>
    </template>
    <AppButton
      v-else
      type="button"
      variant="primary"
      class="col-span-full"
      :disabled="savingNote"
      @click="leave(() => emit('next'))"
    >
      Suivant
    </AppButton>
  </div>
</template>
