<script setup lang="ts">
import { computed } from 'vue'
import { formatReading, type Claim, type QuizItem } from '../../application/session.ts'
import AppButton from '../shared/AppButton.vue'
import FuriganaText from '../shared/FuriganaText.vue'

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

function readings(list: readonly string[]): readonly string[] {
  return list.length === 0 ? ['—'] : list.map(formatReading)
}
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
  <h2 v-if="item.kind === 'kanji'" class="text-center text-kanji font-normal" lang="ja">
    {{ item.kanji.character }}
  </h2>
  <!-- A kana word is shown as asked, its kanji form below (regles.md §5). -->
  <h2 v-else class="text-center text-word font-normal" lang="ja">
    <FuriganaText
      v-if="item.word.furigana && !item.word.kanaUsual"
      :segments="item.word.furigana"
    />
    <template v-else>{{ item.word.reading }}</template>
  </h2>
  <dl
    class="grid grid-cols-[max-content_1fr] items-baseline gap-x-4 gap-y-2 text-lg [&>dt]:text-muted"
  >
    <template v-if="item.kind === 'kanji'">
      <!-- A reading never splits across lines: う（まれる）, not う（まれ / る）. The line breaks after 、. -->
      <dt>Sens</dt>
      <dd>{{ item.kanji.meanings.join(', ') }}</dd>
      <dt>On</dt>
      <dd lang="ja">
        <template v-for="(reading, position) in readings(item.kanji.onReadings)" :key="position">
          <template v-if="position > 0">、</template>
          <span class="whitespace-nowrap">{{ reading }}</span>
        </template>
      </dd>
      <dt>Kun</dt>
      <dd lang="ja">
        <template v-for="(reading, position) in readings(item.kanji.kunReadings)" :key="position">
          <template v-if="position > 0">、</template>
          <span class="whitespace-nowrap">{{ reading }}</span>
        </template>
      </dd>
      <dt>Traits</dt>
      <dd>{{ item.kanji.strokeCount }}</dd>
      <template v-if="item.seenWords.length > 0">
        <dt>Mots vus</dt>
        <dd class="seen-words" lang="ja">
          <template v-for="(word, position) in item.seenWords" :key="word.rank">
            <template v-if="position > 0">、</template>
            <FuriganaText v-if="word.furigana" :segments="word.furigana" />
          </template>
        </dd>
      </template>
    </template>
    <template v-else>
      <dt>Catégorie</dt>
      <dd>{{ item.word.category }}</dd>
      <dt>Lecture</dt>
      <dd lang="ja">{{ item.word.reading }}</dd>
      <dt>Traduction</dt>
      <dd>{{ item.word.translation }}</dd>
      <template v-if="item.word.kanaUsual && item.word.furigana">
        <dt>Forme kanji</dt>
        <dd><FuriganaText :segments="item.word.furigana" /></dd>
      </template>
      <dt>Exemple</dt>
      <dd>
        <span lang="ja">{{ item.word.example }}</span><br />{{ item.word.exampleTranslation }}
      </dd>
      <template v-if="item.word.remark">
        <dt>Remarque</dt>
        <dd>{{ item.word.remark }}</dd>
      </template>
    </template>
    <template v-if="chosen !== null">
      <dt>Ton choix</dt>
      <dd>{{ chosen }}</dd>
    </template>
    <template v-if="typed">
      <dt>Ta réponse</dt>
      <dd>{{ typed }}</dd>
    </template>
  </dl>
  <section v-if="item.kind === 'word' && item.word.particleNote" class="particle-note">
    <h3 class="text-lg font-bold text-muted">Rôle de la particule</h3>
    <p class="mt-1">{{ item.word.particleNote.role }}</p>
    <ul class="mt-1 list-disc pl-5">
      <li v-for="(example, position) in item.word.particleNote.examples" :key="position">
        <span lang="ja">{{ example.japanese }}</span><br />{{ example.french }}
      </li>
    </ul>
  </section>
  <section v-if="item.notes.length > 0">
    <h3 class="text-lg font-bold text-muted">Notes</h3>
    <ul class="mt-1 list-disc pl-5">
      <li v-for="(note, position) in item.notes" :key="position">{{ note }}</li>
    </ul>
  </section>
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
