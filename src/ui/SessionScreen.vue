<script setup lang="ts">
import { onUnmounted } from 'vue'
import CorrectionScreen from './CorrectionScreen.vue'
import QuestionScreen from './QuestionScreen.vue'
import { useSession } from './use-session.ts'

const {
  session,
  index,
  claim,
  chosen,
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

// Every answer is already saved (D42): leaving drops only what is shown; home offers to resume.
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
      :busy="busy"
      @checked="onChecked"
      @next="next"
    />
  </template>
  <template v-else-if="screen === 'end'">
    <p class="message">Session terminée.</p>
    <p v-if="score !== null" class="score">
      Note : {{ score.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) }} / 20
    </p>
    <button type="button" class="primary" @click="leaveSession">Retour à l’accueil</button>
  </template>
</template>
