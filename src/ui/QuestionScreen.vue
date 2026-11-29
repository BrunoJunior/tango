<script setup lang="ts">
import type { Claim, QuizKanji } from '../application/session.ts'

defineProps<{ kanji: QuizKanji; position: number; total: number; busy: boolean }>()
const emit = defineEmits<{ claim: [claim: Claim] }>()
const typedAnswer = defineModel<string>('typedAnswer', { required: true })
</script>

<template>
  <p class="progress">{{ position }} / {{ total }}</p>
  <h2 class="kanji" lang="ja">{{ kanji.character }}</h2>
  <label class="typed-answer">
    Sens (facultatif)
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
