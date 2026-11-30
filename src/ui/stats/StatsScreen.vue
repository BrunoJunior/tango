<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { startMostFailedSession } from '../../application/session.ts'
import {
  completionPercentText,
  loadJlptCompletion,
  loadMostFailed,
  type LevelCompletion,
  type MostFailedItem,
  type Status,
} from '../../application/stats.ts'
import AppButton from '../shared/AppButton.vue'
import FuriganaText from '../shared/FuriganaText.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { useSession } from '../session/use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
const completion = ref<readonly LevelCompletion[] | null>(null)
const mostFailed = ref<readonly MostFailedItem[] | null>(null)
const error = ref<string | null>(null)

/** One row per level, its text the equivalent of its bar: « 2 / 79 (2 %) ». */
const rows = computed(() =>
  completion.value?.map(({ level, completed, total }) => ({
    id: `jlpt-${level ?? 'none'}`,
    name: level ?? 'Hors JLPT',
    completed,
    total,
    share: `${completed} / ${total} (${completionPercentText(completed, total)})`,
  })),
)

const STATUS_LABELS: Readonly<Record<Status, string>> = {
  new: 'nouveau',
  seen: 'vu',
  inProgress: 'en cours',
  known: 'connu',
  mastered: 'assimilé',
}

function meaning(item: MostFailedItem): string {
  return item.kind === 'kanji' ? item.kanji.meanings.join(', ') : item.word.translation
}

onMounted(async () => {
  try {
    ;[completion.value, mostFailed.value] = await Promise.all([
      loadJlptCompletion(),
      loadMostFailed(),
    ])
  } catch (cause) {
    console.error(cause)
    error.value = 'Impossible de calculer les statistiques.'
  }
})

async function startMostFailed(): Promise<void> {
  await run('Impossible de lancer la session.', async () => {
    const started = await startMostFailedSession(new Date())
    // Nothing failed any more (answered in another tab): the list says so.
    if (started.items.length === 0) {
      mostFailed.value = []
      return
    }
    // Stats left while the session loaded: opening it there would put it behind that screen in
    // the history (D82). It is stored, so home offers to resume it (D79).
    if (router.currentRoute.value.name !== 'stats') return
    showSession(started, 0)
    // Replaces Stats, one screen above home at most: back during the session leads home (D82).
    void router.replace({ name: 'session' })
  })
}
</script>

<template>
  <HeaderScreen title="Statistiques">
    <!-- One section per statistic, each under its own h3 (D95). -->
    <section v-if="rows" aria-labelledby="jlpt-completion" class="flex flex-col gap-3">
      <h3 id="jlpt-completion" class="text-lg font-bold">Complétion JLPT</h3>
      <p>Kanji au statut « connu » ou mieux. Les mots n’ont pas de niveau JLPT.</p>
      <ul class="flex flex-col gap-3">
        <li v-for="row in rows" :key="row.id">
          <div class="flex justify-between gap-2">
            <span :id="row.id" class="font-bold">{{ row.name }}</span>
            <span>{{ row.share }}</span>
          </div>
          <progress
            :value="row.completed"
            :max="row.total"
            :aria-labelledby="row.id"
            class="block h-2 w-full appearance-none overflow-hidden rounded-full bg-selected [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-selected [&::-webkit-progress-value]:bg-accent"
          ></progress>
        </li>
      </ul>
    </section>
    <section v-if="mostFailed" aria-labelledby="most-failed" class="flex flex-col gap-3">
      <h3 id="most-failed" class="text-lg font-bold">Les plus ratés</h3>
      <template v-if="mostFailed.length > 0">
        <p>Éléments oubliés au moins une fois, les plus oubliés d’abord.</p>
        <AppButton type="button" variant="primary" :disabled="busy" @click="startMostFailed">
          Réviser les plus ratés ({{ mostFailed.length }})
        </AppButton>
        <ol class="flex flex-col">
          <li
            v-for="item in mostFailed"
            :key="item.cardKey"
            class="flex items-center gap-3 border-t border-border py-2"
          >
            <span lang="ja" class="min-w-12 shrink-0 text-2xl">
              <template v-if="item.kind === 'kanji'">{{ item.kanji.character }}</template>
              <FuriganaText
                v-else-if="item.word.furigana && !item.word.kanaUsual"
                :segments="item.word.furigana"
              />
              <template v-else>{{ item.word.reading }}</template>
            </span>
            <span class="min-w-0 flex-1">{{ meaning(item) }}</span>
            <span class="shrink-0 text-right">
              {{ item.lapses }} {{ item.lapses === 1 ? 'oubli' : 'oublis' }}<br />
              <span class="text-muted">{{ STATUS_LABELS[item.status] }}</span>
            </span>
          </li>
        </ol>
      </template>
      <p v-else>Aucun élément oublié pour l’instant.</p>
    </section>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
  </HeaderScreen>
</template>
