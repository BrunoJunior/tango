<script setup lang="ts">
import { questionForm, type Claim, type QuizItem } from '../../application/session.ts'
import { computed } from 'vue'
import AppButton from '../shared/AppButton.vue'
import FuriganaText from '../shared/FuriganaText.vue'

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
const wordForm = computed(() => (props.item.kind === 'word' ? questionForm(props.item.word) : null))
</script>

<template>
  <p class="text-right text-muted">{{ position }} / {{ total }}</p>
  <h2 v-if="item.kind === 'kanji'" class="text-center text-kanji font-normal" lang="ja">
    {{ item.kanji.character }}
  </h2>
  <template v-else-if="wordForm">
    <h2 class="text-center text-word font-normal">
      <FuriganaText :segments="wordForm.segments" />
    </h2>
    <p v-if="wordForm.reading" class="text-center text-2xl" lang="ja">{{ wordForm.reading }}</p>
    <p class="text-center text-muted">{{ item.word.category }}</p>
  </template>
  <div v-if="choices" class="choices mt-auto flex flex-col gap-3 pb-2">
    <AppButton
      v-for="choice in choices"
      :key="choice"
      type="button"
      variant="choice"
      :disabled="busy"
      @click="emit('choose', choice)"
    >
      {{ choice }}
    </AppButton>
  </div>
  <template v-else>
    <label>
      {{ item.kind === 'kanji' ? 'Sens' : 'Traduction' }} (facultatif)
      <input v-model="typedAnswer" type="text" autocomplete="off" autocapitalize="off" />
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
