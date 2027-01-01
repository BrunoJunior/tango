<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import {
  loadStudyList,
  removeFromStudyList,
  startStudyListPractice,
  type DetailedItem,
} from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import ItemSheets from '../shared/ItemSheets.vue'
import { goHome, openAboveHome } from '../router.ts'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()

/** The personal list, most recently added first (D131); null until read. */
const items = ref<readonly DetailedItem[] | null>(null)
const error = ref<string | null>(null)
/** Of the last removal. */
const status = ref<string | null>(null)
const removeError = ref<string | null>(null)
const removing = ref(false)
const sheets = useTemplateRef('sheets')

onMounted(async () => {
  try {
    items.value = await loadStudyList()
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de lire ta liste.'
  }
})

function onSaved(cardKey: string, text: string): void {
  items.value =
    items.value?.map((item) =>
      item.cardKey === cardKey ? { ...item, personalNote: text } : item,
    ) ?? null
}

/**
 * Takes the card out of the list, its note typed but not saved saved first. The sheet strip shows
 * the next card, or the previous one at the end; the last one out leads home (D132).
 */
async function remove(cardKey: string, saveNote: () => Promise<boolean>): Promise<void> {
  status.value = null
  removeError.value = null
  removing.value = true
  try {
    if (!(await saveNote())) return
    await removeFromStudyList(cardKey)
    items.value = items.value?.filter((item) => item.cardKey !== cardKey) ?? null
    if (items.value?.length === 0) return goHome()
    status.value = 'Carte retirée de ta liste.'
    // The button of the removed sheet is gone: the focus would fall back to the page.
    await nextTick()
    sheets.value?.focusStrip()
  } catch (cause) {
    console.error(cause)
    removeError.value = 'Impossible de retirer la carte de ta liste.'
  } finally {
    removing.value = false
  }
}

/** A practice on every card of the list, stored nowhere (D150). */
async function practise(): Promise<void> {
  await run('Impossible de lancer l’entraînement.', async () => {
    const started = await startStudyListPractice()
    // Emptied in another tab: the screen says so.
    if (started.items.length === 0) {
      items.value = []
      return
    }
    // Left while it loaded: opening it would put it above that screen (D82).
    if (router.currentRoute.value.name !== 'studyList') return
    showSession(started, 0)
    await openAboveHome('session')
  })
}
</script>

<template>
  <HeaderScreen title="Ma liste">
    <template v-if="items && items.length > 0">
      <AppButton
        type="button"
        variant="primary"
        aria-describedby="practice-hint"
        :disabled="busy"
        @click="practise"
      >
        Réviser ma liste ({{ items.length }})
      </AppButton>
      <p id="practice-hint" class="text-muted">
        Un entraînement : aucune réponse n’est enregistrée.
      </p>
    </template>
    <ItemSheets
      v-if="items && items.length > 0"
      ref="sheets"
      :items="items"
      label="Ma liste, de la carte ajoutée en dernier à la première"
      @saved="onSaved"
    >
      <template #actions="{ item, saveNote }">
        <AppButton type="button" :disabled="removing" @click="remove(item.cardKey, saveNote)">
          Retirer de ma liste
        </AppButton>
      </template>
    </ItemSheets>
    <p v-else-if="items">Aucun élément dans ta liste</p>
    <p role="status" class="empty:sr-only">{{ status }}</p>
    <p v-if="removeError" role="alert" class="text-error">{{ removeError }}</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
