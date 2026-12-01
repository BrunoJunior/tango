<script setup lang="ts">
import { computed, ref } from 'vue'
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
/** Asked from French to Japanese: the answer, typed or chosen, is Japanese (D101). */
const answerLang = computed(() => (props.item.frenchQuestion ? 'ja' : undefined))
/** Right or wrong once known without self-assessment: a choice, or a matched typed answer. */
const verdict = computed(() => {
  if (props.chosen !== null) return props.chosen === props.item.multipleChoice.answer
  return props.matched ? true : null
})

const NOTE_ERROR_ID = 'note-error'
/** The personal note as typed (D115). */
const note = ref(props.item.personalNote)
/** The personal note as stored: the field differs from it until saved. */
const savedNote = ref(props.item.personalNote)
const savingNote = ref(false)
const noteStatus = ref<string | null>(null)
const noteError = ref<string | null>(null)

/**
 * Saves the personal note without leaving the correction; the answer is already saved, or saved
 * after it (D42). On failure, the typed text stays in the field. Tells whether it was saved.
 */
async function saveNote(): Promise<boolean> {
  noteStatus.value = null
  noteError.value = null
  let text: string
  try {
    text = personalNoteText(note.value)
  } catch (cause) {
    noteError.value = `${(cause as Error).message}. Rien n’a été enregistré.`
    return false
  }
  savingNote.value = true
  try {
    await savePersonalNote(props.item.cardKey, text)
    note.value = text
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
async function leave(action: () => void): Promise<void> {
  if (note.value.trim() === savedNote.value || (await saveNote())) action()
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
  <!-- novalidate: the French message of personalNoteText, not the browser's, explains a refusal. -->
  <AppTile as="form" class="flex flex-col gap-3" novalidate @submit.prevent="saveNote">
    <label>
      Ta note
      <span class="whitespace-nowrap">({{ NOTE_MAX_LENGTH }} caractères au plus)</span>
      <!-- Grows with the note: a scrolled field would hide its first lines. -->
      <textarea
        v-model="note"
        :maxlength="NOTE_MAX_LENGTH"
        class="min-h-24 resize-none field-sizing-content"
        :aria-describedby="noteError ? NOTE_ERROR_ID : undefined"
        @input="noteStatus = null"
      />
    </label>
    <AppButton type="submit" :disabled="busy || savingNote">Enregistrer la note</AppButton>
    <p v-if="noteStatus" role="status">{{ noteStatus }}</p>
    <p v-if="noteError" :id="NOTE_ERROR_ID" role="alert" class="text-error">{{ noteError }}</p>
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
