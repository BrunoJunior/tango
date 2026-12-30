<script setup lang="ts">
import { computed } from 'vue'
import {
  formatReading,
  studyDayEnd,
  type AnswerSuccess,
  type DetailedItem,
} from '../../application/session.ts'
import FuriganaText from './FuriganaText.vue'
import ItemRibbon from './ItemRibbon.vue'

/**
 * Everything known about a kanji or a word, as the correction shows it (regles.md §13), with a
 * corner ribbon telling a kanji from a word (D98). Rows of the caller's own go in the slot, at the
 * end of the list.
 */
const props = withDefaults(
  defineProps<{
    item: DetailedItem
    heading?: 'h2' | 'h3'
    /** Its personal note is left out: the correction shows it in its own field (D115). */
    hidePersonalNote?: boolean
    /**
     * Its next review and success are left out: the correction reads its details at session start,
     * before the answer (D139).
     */
    hideReviewStats?: boolean
  }>(),
  { heading: 'h2' },
)
/** The headings of its sections, one level below the item's. */
const subheading = computed(() => (props.heading === 'h2' ? 'h3' : 'h4'))
/** The personal note first, then the history ones. */
const notes = computed(() =>
  props.item.personalNote && !props.hidePersonalNote
    ? [props.item.personalNote, ...props.item.notes]
    : props.item.notes,
)

const reviewDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
/** A card due before the next 4 a.m. switch is reviewed today, even overdue (D139). */
const nextReview = computed(() => {
  const { due } = props.item
  if (!due) return null
  return due < studyDayEnd(new Date()) ? 'aujourd’hui' : reviewDate.format(due)
})

/** « 67 % (2 / 3) », rounded like the daily error rate (D99). */
function successText({ right, answers }: AnswerSuccess): string {
  return `${Math.round((right / answers) * 100)}\u00a0% (${right} / ${answers})`
}

function readings(list: readonly string[]): readonly string[] {
  return list.length === 0 ? ['—'] : list.map(formatReading)
}
</script>

<template>
  <div class="@container relative flex flex-col gap-4">
    <ItemRibbon :item="item" />
    <component
      :is="heading"
      v-if="item.kind === 'kanji'"
      class="text-center text-kanji font-normal"
      lang="ja"
    >
      {{ item.kanji.character }}
    </component>
    <!-- A kana word is shown as asked, its kanji form below (regles.md §5). -->
    <component :is="heading" v-else class="text-center text-word font-normal" lang="ja">
      <FuriganaText
        v-if="item.word.furigana && !item.word.kanaUsual"
        :segments="item.word.furigana"
      />
      <template v-else>{{ item.word.reading }}</template>
    </component>
    <!-- Narrower than 14rem (large text sizes), each value goes below its label: beside the widest
         label, it would have almost no room left. A word longer than the line breaks. -->
    <dl
      class="grid items-baseline gap-x-4 gap-y-2 text-lg wrap-anywhere @min-[14rem]:grid-cols-[max-content_minmax(0,1fr)] [&>dt]:text-muted"
    >
      <template v-if="item.kind === 'kanji'">
        <!-- A reading never splits across lines: う（まれる）, not う（まれ / る）. The line breaks after 、:
             <wbr> allows it even before 〜, where Japanese line breaking forbids one (付, D74). -->
        <dt>Sens</dt>
        <dd>{{ item.kanji.meanings.join(', ') }}</dd>
        <dt>On</dt>
        <dd lang="ja">
          <template v-for="(reading, position) in readings(item.kanji.onReadings)" :key="position">
            <template v-if="position > 0">、<wbr /></template>
            <span class="whitespace-nowrap">{{ reading }}</span>
          </template>
        </dd>
        <dt>Kun</dt>
        <dd lang="ja">
          <template v-for="(reading, position) in readings(item.kanji.kunReadings)" :key="position">
            <template v-if="position > 0">、<wbr /></template>
            <span class="whitespace-nowrap">{{ reading }}</span>
          </template>
        </dd>
        <dt>Traits</dt>
        <dd>{{ item.kanji.strokeCount }}</dd>
        <template v-if="item.kanji.parts.length > 0">
          <dt>Clés</dt>
          <dd>
            <template v-for="(part, position) in item.kanji.parts" :key="position">
              <template v-if="position > 0"> · </template>
              <span class="inline-block"
                ><span lang="ja">{{ part.glyph }}</span> {{ part.meaning }}</span
              >
            </template>
          </dd>
        </template>
        <template v-if="item.seenWords.length > 0">
          <dt>Mots vus</dt>
          <dd class="seen-words" lang="ja">
            <template v-for="(word, position) in item.seenWords" :key="word.rank">
              <template v-if="position > 0">、<wbr /></template>
              <FuriganaText v-if="word.furigana" :segments="word.furigana" />
            </template>
          </dd>
        </template>
      </template>
      <template v-else>
        <template v-if="item.facet === 'fr_jp'">
          <dt>Question</dt>
          <dd>
            <span aria-hidden="true">Français → japonais</span>
            <span class="sr-only">du français vers le japonais</span>
          </dd>
        </template>
        <template v-if="item.facet === 'reading'">
          <dt>Question</dt>
          <dd>Lecture</dd>
        </template>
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
      <template v-if="!hideReviewStats">
        <template v-if="nextReview">
          <dt>À revoir</dt>
          <dd>{{ nextReview }}</dd>
        </template>
        <template v-if="item.success">
          <dt>Réussite</dt>
          <dd>{{ successText(item.success) }}</dd>
        </template>
      </template>
      <slot />
    </dl>
    <section v-if="item.kind === 'word' && item.word.particleNote" class="particle-note">
      <component :is="subheading" class="text-lg font-bold text-muted">
        Rôle de la particule
      </component>
      <p class="mt-1">{{ item.word.particleNote.role }}</p>
      <ul class="mt-1 list-disc pl-5">
        <li v-for="(example, position) in item.word.particleNote.examples" :key="position">
          <span lang="ja">{{ example.japanese }}</span><br />{{ example.french }}
        </li>
      </ul>
    </section>
    <section v-if="notes.length > 0">
      <component :is="subheading" class="text-lg font-bold text-muted">Notes</component>
      <!-- A personal note keeps its line breaks. -->
      <ul class="mt-1 list-disc pl-5">
        <li v-for="(note, position) in notes" :key="position" class="whitespace-pre-line">
          {{ note }}
        </li>
      </ul>
    </section>
  </div>
</template>
