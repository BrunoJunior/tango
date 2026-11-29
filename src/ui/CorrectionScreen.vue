<script setup lang="ts">
import { computed } from 'vue'
import type { Claim, SessionKanji } from '../application/session.ts'

const props = defineProps<{
  kanji: SessionKanji
  claim: Claim
  typedAnswer: string
  busy: boolean
}>()
const emit = defineEmits<{ checked: [wasRight: boolean]; next: [] }>()

const typed = computed(() => props.typedAnswer.trim())

function readings(list: readonly string[]): string {
  return list.length === 0 ? '—' : list.join('、')
}
</script>

<template>
  <h2 class="kanji" lang="ja">{{ kanji.character }}</h2>
  <dl class="correction">
    <dt>Sens<template v-if="kanji.meaningLanguage === 'en'"> (en anglais)</template></dt>
    <dd :lang="kanji.meaningLanguage">{{ kanji.meanings.join(', ') }}</dd>
    <dt>On</dt>
    <dd lang="ja">{{ readings(kanji.onReadings) }}</dd>
    <dt>Kun</dt>
    <dd lang="ja">{{ readings(kanji.kunReadings) }}</dd>
    <dt>Traits</dt>
    <dd>{{ kanji.strokeCount }}</dd>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd>{{ typed }}</dd>
    </template>
  </dl>
  <section v-if="kanji.notes.length > 0" class="notes">
    <h3>Notes</h3>
    <ul>
      <li v-for="(note, position) in kanji.notes" :key="position">{{ note }}</li>
    </ul>
  </section>
  <div v-if="claim === 'know'" class="actions">
    <button type="button" class="primary" :disabled="busy" @click="emit('checked', true)">
      J'avais juste
    </button>
    <button type="button" :disabled="busy" @click="emit('checked', false)">J'avais faux</button>
  </div>
  <div v-else class="actions">
    <button type="button" class="primary" @click="emit('next')">Suivant</button>
  </div>
</template>
