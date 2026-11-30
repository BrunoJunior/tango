<script setup lang="ts">
import type { Claim, QuizItem, Word } from '../application/session.ts'
import FuriganaText from './FuriganaText.vue'

defineProps<{ item: QuizItem; position: number; total: number; busy: boolean }>()
const emit = defineEmits<{ claim: [claim: Claim] }>()
const typedAnswer = defineModel<string>('typedAnswer', { required: true })

// D64: never furigana, except for a non-jōyō word; a kana word shows its kana.
function shownForm(word: Word): string {
  return word.kanaUsual || word.kanjiForm === null ? word.reading : word.kanjiForm
}
</script>

<template>
  <p class="progress">{{ position }} / {{ total }}</p>
  <h2 v-if="item.kind === 'kanji'" class="kanji" lang="ja">{{ item.kanji.character }}</h2>
  <template v-else>
    <h2 class="word" lang="ja">
      <FuriganaText v-if="item.word.nonJoyo && item.word.furigana" :segments="item.word.furigana" />
      <template v-else>{{ shownForm(item.word) }}</template>
    </h2>
    <!-- A homograph is ambiguous without its reading (regles.md §10). -->
    <p v-if="item.word.homograph && !item.word.kanaUsual" class="reading" lang="ja">
      {{ item.word.reading }}
    </p>
    <p class="category">{{ item.word.category }}</p>
  </template>
  <label class="typed-answer">
    {{ item.kind === 'kanji' ? 'Sens' : 'Traduction' }} (facultatif)
    <input v-model="typedAnswer" type="text" autocomplete="off" autocapitalize="off" />
  </label>
  <div class="actions">
    <button type="button" class="primary" :disabled="busy" @click="emit('claim', 'know')">
      Je sais
    </button>
    <button type="button" :disabled="busy" @click="emit('claim', 'dontKnow')">
      Je ne sais pas
    </button>
  </div>
</template>
