<script setup lang="ts">
import { computed } from 'vue'
import { formatReading, type Claim, type QuizItem } from '../application/session.ts'
import FuriganaText from './FuriganaText.vue'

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
  <p v-if="chosen !== null" class="verdict" :class="choseRight ? 'right' : 'wrong'" role="status">
    {{ choseRight ? 'Bonne réponse !' : 'Mauvaise réponse.' }}
  </p>
  <template v-if="item.kind === 'kanji'">
    <h2 class="kanji" lang="ja">{{ item.kanji.character }}</h2>
    <dl class="correction">
      <dt>Sens</dt>
      <dd>{{ item.kanji.meanings.join(', ') }}</dd>
      <dt>On</dt>
      <dd lang="ja">
        <template v-for="(reading, position) in readings(item.kanji.onReadings)" :key="position">
          <template v-if="position > 0">、</template>
          <span class="kanji-reading">{{ reading }}</span>
        </template>
      </dd>
      <dt>Kun</dt>
      <dd lang="ja">
        <template v-for="(reading, position) in readings(item.kanji.kunReadings)" :key="position">
          <template v-if="position > 0">、</template>
          <span class="kanji-reading">{{ reading }}</span>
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
      <template v-if="chosen !== null">
        <dt>Ton choix</dt>
        <dd>{{ chosen }}</dd>
      </template>
      <template v-if="typed">
        <dt>Ta réponse</dt>
        <dd>{{ typed }}</dd>
      </template>
    </dl>
  </template>
  <template v-else>
    <!-- A kana word is shown as asked, its kanji form below (regles.md §5). -->
    <h2 class="word" lang="ja">
      <FuriganaText
        v-if="item.word.furigana && !item.word.kanaUsual"
        :segments="item.word.furigana"
      />
      <template v-else>{{ item.word.reading }}</template>
    </h2>
    <dl class="correction">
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
      <template v-if="chosen !== null">
        <dt>Ton choix</dt>
        <dd>{{ chosen }}</dd>
      </template>
      <template v-if="typed">
        <dt>Ta réponse</dt>
        <dd>{{ typed }}</dd>
      </template>
    </dl>
    <section v-if="item.word.particleNote" class="particle-note">
      <h3>Rôle de la particule</h3>
      <p>{{ item.word.particleNote.role }}</p>
      <ul>
        <li v-for="(example, position) in item.word.particleNote.examples" :key="position">
          <span lang="ja">{{ example.japanese }}</span><br />{{ example.french }}
        </li>
      </ul>
    </section>
  </template>
  <section v-if="item.notes.length > 0" class="notes">
    <h3>Notes</h3>
    <ul>
      <li v-for="(note, position) in item.notes" :key="position">{{ note }}</li>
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
