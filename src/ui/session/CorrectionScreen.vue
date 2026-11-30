<script setup lang="ts">
import { computed } from 'vue'
import type { Claim, QuizItem } from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import ItemDetail from '../shared/ItemDetail.vue'

const props = defineProps<{
  item: QuizItem
  claim: Claim
  typedAnswer: string
  /** The choice picked after "Pas sûr", else null. */
  chosen: string | null
  busy: boolean
}>()
const emit = defineEmits<{ checked: [wasRight: boolean]; next: [] }>()

const typed = computed(() => props.typedAnswer.trim())
const choseRight = computed(() => props.chosen === props.item.multipleChoice.answer)
</script>

<template>
  <p
    v-if="chosen !== null"
    class="text-center text-xl font-semibold"
    :class="choseRight ? 'text-success' : 'text-error'"
    role="status"
  >
    {{ choseRight ? 'Bonne réponse !' : 'Mauvaise réponse.' }}
  </p>
  <ItemDetail :item="item">
    <template v-if="chosen !== null">
      <dt>Ton choix</dt>
      <dd>{{ chosen }}</dd>
    </template>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd>{{ typed }}</dd>
    </template>
  </ItemDetail>
  <div class="mt-auto grid grid-cols-2 gap-3 pb-2">
    <template v-if="claim === 'know'">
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
