<script setup lang="ts">
import { computed } from 'vue'
import type { Claim, QuizItem } from '../../application/session.ts'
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
  <AppTile :as="ItemDetail" :item="item" class="px-3 py-4">
    <template v-if="chosen !== null">
      <dt>Ton choix</dt>
      <dd :lang="answerLang">{{ chosen }}</dd>
    </template>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd :lang="answerLang">{{ typed }}</dd>
    </template>
  </AppTile>
  <div class="mt-auto grid grid-cols-2 gap-3 pb-2">
    <template v-if="claim === 'know' && !matched">
      <AppButton type="button" variant="primary" :disabled="busy" @click="emit('checked', true)">
        J'avais juste
      </AppButton>
      <AppButton type="button" :disabled="busy" @click="emit('checked', false)">
        J'avais faux
      </AppButton>
    </template>
    <AppButton v-else type="button" variant="primary" class="col-span-full" @click="emit('next')">
      Suivant
    </AppButton>
  </div>
</template>
