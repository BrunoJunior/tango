<script setup lang="ts">
import { onUnmounted } from 'vue'
import { scoreText } from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import CorrectionScreen from './CorrectionScreen.vue'
import QuestionScreen from './QuestionScreen.vue'
import { useSession } from './use-session.ts'

const {
  session,
  index,
  claim,
  chosen,
  matched,
  typedAnswer,
  score,
  busy,
  current,
  screen,
  closeSession,
  leaveSession,
  onClaim,
  onChoose,
  onChecked,
  next,
} = useSession()

// Every answer is already saved (D42), except in a practice, which stores nothing (D150): leaving
// drops only what is shown; home offers to resume a real session.
onUnmounted(closeSession)
</script>

<template>
  <template v-if="(screen === 'question' || screen === 'choices') && session && current">
    <QuestionScreen
      v-model:typed-answer="typedAnswer"
      :item="current"
      :position="index + 1"
      :total="session.items.length"
      :busy="busy"
      :choices="screen === 'choices' ? current.multipleChoice.choices : null"
      @claim="onClaim"
      @choose="onChoose"
    />
  </template>
  <template v-else-if="screen === 'correction' && current && claim">
    <CorrectionScreen
      :item="current"
      :claim="claim"
      :typed-answer="typedAnswer"
      :chosen="chosen"
      :matched="matched"
      :busy="busy"
      @checked="onChecked"
      @next="next"
    />
  </template>
  <template v-else-if="screen === 'end'">
    <h2 class="my-5 text-center text-xl">
      {{ session?.practice ? 'Entraînement terminé.' : 'Session terminée.' }}
    </h2>
    <p v-if="score !== null" class="text-center text-score font-semibold text-accent">
      Note : {{ scoreText(score) }}
    </p>
    <p v-if="session?.practice" class="text-center">Rien n’a été enregistré.</p>
    <AppButton type="button" variant="primary" @click="leaveSession">
      Retour à l’accueil
    </AppButton>
  </template>
</template>
