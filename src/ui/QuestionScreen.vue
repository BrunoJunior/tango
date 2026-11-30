<script setup lang="ts">
import { questionForm, type Claim, type QuizItem } from '../application/session.ts'
import { computed } from 'vue'
import FuriganaText from './FuriganaText.vue'

const props = defineProps<{ item: QuizItem; position: number; total: number; busy: boolean }>()
const emit = defineEmits<{ claim: [claim: Claim] }>()
const typedAnswer = defineModel<string>('typedAnswer', { required: true })
const wordForm = computed(() => (props.item.kind === 'word' ? questionForm(props.item.word) : null))
</script>

<template>
  <p class="progress">{{ position }} / {{ total }}</p>
  <h2 v-if="item.kind === 'kanji'" class="kanji" lang="ja">{{ item.kanji.character }}</h2>
  <template v-else-if="wordForm">
    <h2 class="word"><FuriganaText :segments="wordForm.segments" /></h2>
    <p v-if="wordForm.reading" class="reading" lang="ja">{{ wordForm.reading }}</p>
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
