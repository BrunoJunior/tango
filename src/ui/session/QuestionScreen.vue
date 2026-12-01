<script setup lang="ts">
import {
  questionForm,
  readingQuestion,
  type Claim,
  type QuizItem,
} from '../../application/session.ts'
import { computed } from 'vue'
import AppButton from '../shared/AppButton.vue'
import AppTile from '../shared/AppTile.vue'
import FuriganaText from '../shared/FuriganaText.vue'
import ItemRibbon from '../shared/ItemRibbon.vue'

const props = defineProps<{
  item: QuizItem
  position: number
  total: number
  busy: boolean
  /** Shown instead of the typed answer and the first choice once "Pas sûr" is picked. */
  choices: readonly string[] | null
}>()
const emit = defineEmits<{ claim: [claim: Claim]; choose: [choice: string] }>()
const typedAnswer = defineModel<string>('typedAnswer', { required: true })
const wordForm = computed(() =>
  props.item.kind === 'word' && props.item.facet === 'jp_fr' ? questionForm(props.item.word) : null,
)
const reading = computed(() =>
  props.item.kind === 'word' && props.item.facet === 'reading'
    ? readingQuestion(props.item.word)
    : null,
)
/**
 * Asked from French to Japanese, or the reading: the answer, typed or chosen, is Japanese (D101,
 * D117).
 */
const answerLang = computed(() =>
  props.item.kind === 'word' && props.item.facet !== 'jp_fr' ? 'ja' : undefined,
)
const answerLabel = computed(() => {
  if (props.item.kind === 'kanji') return 'Sens'
  if (reading.value) return 'Lecture'
  return props.item.frenchQuestion ? 'Mot japonais' : 'Traduction'
})

/**
 * Enter in the answer field is "Je sais" (D100), except on a blank answer, while busy or within
 * the tap guard of the app shell (its `settling` class, D43), and while an input method converts
 * kana: that Enter only confirms the conversion (keyCode 229 where `isComposing` is missing).
 */
function onEnter(event: KeyboardEvent): void {
  const composing = event.isComposing || event.keyCode === 229
  const settling = (event.target as HTMLElement).closest('.settling') !== null
  if (composing || settling || props.busy || typedAnswer.value.trim() === '') return
  emit('claim', 'know')
}
</script>

<template>
  <!-- The question in a tile like its correction (D106): the ribbon in the corner, the counter centred. -->
  <AppTile as="div" class="relative flex flex-col gap-4 px-3 py-4">
    <p class="text-center text-muted">{{ position }} / {{ total }}</p>
    <ItemRibbon :kind="item.kind" />
    <h2 v-if="item.kind === 'kanji'" class="text-center text-kanji font-normal" lang="ja">
      {{ item.kanji.character }}
    </h2>
    <!-- Never the Japanese: no furigana, no example sentence, which holds the word (D101). -->
    <template v-else-if="item.frenchQuestion">
      <p class="text-center text-muted">
        <span aria-hidden="true">Français → japonais</span>
        <span class="sr-only">Question du français vers le japonais</span>
      </p>
      <h2 class="text-center text-2xl font-semibold">{{ item.frenchQuestion.translation }}</h2>
      <p class="text-center text-muted">{{ item.frenchQuestion.category }}</p>
      <p v-if="item.frenchQuestion.otherWords.length > 0" class="text-center">
        Autre mot que
        <span lang="ja">{{ item.frenchQuestion.otherWords.join('、') }}</span>
      </p>
    </template>
    <!-- The kanji form without furigana: the reading is the answer (D117). -->
    <template v-else-if="reading">
      <p class="text-center text-muted">Lecture</p>
      <h2 class="text-center text-word font-normal" lang="ja">{{ reading.kanjiForm }}</h2>
      <p v-if="reading.translation" class="text-center text-xl">{{ reading.translation }}</p>
      <p class="text-center text-muted">{{ reading.category }}</p>
    </template>
    <template v-else-if="wordForm">
      <h2 class="text-center text-word font-normal">
        <FuriganaText :segments="wordForm.segments" />
      </h2>
      <p v-if="wordForm.reading" class="text-center text-2xl" lang="ja">{{ wordForm.reading }}</p>
      <p class="text-center text-muted">{{ item.word.category }}</p>
    </template>
  </AppTile>
  <div v-if="choices" class="choices mt-auto flex flex-col gap-3 pb-2">
    <AppButton
      v-for="choice in choices"
      :key="choice"
      type="button"
      variant="choice"
      :lang="answerLang"
      :disabled="busy"
      @click="emit('choose', choice)"
    >
      {{ choice }}
    </AppButton>
  </div>
  <template v-else>
    <label>
      {{ answerLabel }} (facultatif)
      <input
        v-model="typedAnswer"
        type="text"
        :lang="answerLang"
        autocomplete="off"
        autocapitalize="off"
        enterkeyhint="done"
        @keydown.enter="onEnter"
      />
    </label>
    <div class="mt-auto grid grid-cols-3 gap-3 pb-2">
      <AppButton type="button" variant="primary" :disabled="busy" @click="emit('claim', 'know')">
        Je sais
      </AppButton>
      <AppButton type="button" :disabled="busy" @click="emit('claim', 'unsure')">Pas sûr</AppButton>
      <AppButton type="button" :disabled="busy" @click="emit('claim', 'dontKnow')">
        Je ne sais pas
      </AppButton>
    </div>
  </template>
</template>
