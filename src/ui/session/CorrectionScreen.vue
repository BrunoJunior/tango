<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { addToStudyList, type Claim, type QuizItem } from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import ItemDetail from '../shared/ItemDetail.vue'
import PersonalNoteTile from '../shared/PersonalNoteTile.vue'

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

const noteTile = useTemplateRef<InstanceType<typeof PersonalNoteTile>>('noteTile')
/** The note tile is writing: leaving would race the write. */
const savingNote = computed(() => noteTile.value?.saving ?? false)

const canAddToList = computed(() => verdict.value !== true && !props.item.inStudyList)
const adding = ref(false)
const added = ref(false)
const addError = ref<string | null>(null)
const addedStatus = useTemplateRef<HTMLElement>('addedStatus')

/** Adds the card to the personal list, which no answer of the session changes (D131, D132). */
async function addToList(): Promise<void> {
  adding.value = true
  addError.value = null
  try {
    await addToStudyList(props.item.cardKey, new Date())
    added.value = true
    // The button that had the focus is gone: keep the focus on the confirmation.
    await nextTick()
    addedStatus.value?.focus()
  } catch (cause) {
    console.error(cause)
    addError.value = 'Impossible d’ajouter la carte à ta liste.'
  } finally {
    adding.value = false
  }
}

// Leaving the correction saves a note typed but not saved first (D115).
async function leave(action: () => void): Promise<void> {
  if (await (noteTile.value?.saveUnsaved() ?? true)) action()
}
</script>

<template>
  <!-- Read first: the focus lands on it, before the item's heading (D145). -->
  <p
    v-if="verdict !== null"
    class="text-center text-xl font-semibold"
    :class="verdict ? 'text-success' : 'text-error'"
    data-screen-heading
  >
    {{ verdict ? 'Bonne réponse !' : 'Mauvaise réponse.' }}
  </p>
  <!-- The same tile as a most failed item (D106). -->
  <AppTile
    :as="ItemDetail"
    :item="item"
    :hide-personal-note="true"
    :hide-review-stats="true"
    class="px-3 py-4"
  >
    <template v-if="chosen !== null">
      <dt>Ton choix</dt>
      <dd :lang="answerLang">{{ chosen }}</dd>
    </template>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd :lang="answerLang">{{ typed }}</dd>
    </template>
  </AppTile>
  <PersonalNoteTile
    ref="noteTile"
    :card-key="item.cardKey"
    :personal-note="item.personalNote"
    :disabled="busy"
  />
  <!-- A card already in the list has no button: removal is on the list screen (D132). -->
  <p v-if="added" ref="addedStatus" role="status" tabindex="-1">Carte ajoutée à ta liste.</p>
  <AppButton
    v-else-if="canAddToList"
    type="button"
    :disabled="busy || savingNote || adding"
    @click="addToList"
  >
    Ajouter à ma liste
  </AppButton>
  <p v-if="addError" role="alert" class="text-error">{{ addError }}</p>
  <!-- Narrower than 14rem (large text sizes), one button per line: a half is too narrow. -->
  <div class="@container mt-auto pb-2">
    <div class="grid gap-3 @min-[14rem]:grid-cols-2">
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
  </div>
</template>
