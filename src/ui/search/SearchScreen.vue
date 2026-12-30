<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { searchItems } from '../../application/search.ts'
import AppButton from '../shared/AppButton.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { subScreenState } from '../router.ts'
import { useSearch } from './use-search.ts'

const router = useRouter()
const { query, searched, found } = useSearch()
const busy = ref(false)
const error = ref<string | null>(null)
const field = useTemplateRef<HTMLInputElement>('field')
/** Empty, not removed, when there is nothing to say: a status inserted with its text may go unread (D145). */
const noResult = computed(() =>
  found.value?.total === 0 ? `Aucun résultat pour « ${searched.value} ».` : '',
)

// Back from the sheets: the query is kept, the keyboard stays down.
onMounted(() => {
  if (query.value === '') field.value?.focus()
})

/** Searches the reference; the sheets open as a sub-screen, none found says so here (D120). */
async function submit(): Promise<void> {
  const text = query.value.trim()
  if (text === '' || busy.value) return
  busy.value = true
  error.value = null
  try {
    found.value = await searchItems(text)
    searched.value = text
    // Left during the search: the sheets would open above another screen (D82).
    if (found.value.total > 0 && router.currentRoute.value.name === 'search') {
      await router.push({ name: 'searchResults', state: subScreenState() })
    }
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de chercher.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <HeaderScreen title="Recherche">
    <form role="search" class="flex flex-col gap-3" @submit.prevent="submit">
      <label for="search-query">Kanji, mot, lecture ou sens en français</label>
      <!-- The button sits at the field's right: Enter searches too. Not disabled while busy: with
           no result, the focus would fall back to the page (D145). -->
      <div class="flex items-stretch gap-2">
        <input
          id="search-query"
          ref="field"
          v-model="query"
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          class="mt-0 min-w-0"
        />
        <AppButton
          type="submit"
          variant="primary"
          aria-label="Rechercher"
          :aria-disabled="busy"
          class="flex shrink-0 items-center px-3"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            class="size-[28px]"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.25 15.25L20 20" />
          </svg>
        </AppButton>
      </div>
    </form>
    <p role="status" class="empty:sr-only">{{ noResult }}</p>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
