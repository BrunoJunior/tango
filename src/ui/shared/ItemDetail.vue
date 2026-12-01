<script setup lang="ts">
import { computed } from 'vue'
import { formatReading, type DetailedItem } from '../../application/session.ts'
import FuriganaText from './FuriganaText.vue'

/**
 * Everything known about a kanji or a word, as the correction shows it (regles.md §13), with a
 * corner ribbon telling a kanji from a word (D98). Rows of the caller's own go in the slot, at the
 * end of the list.
 */
const props = withDefaults(defineProps<{ item: DetailedItem; heading?: 'h2' | 'h3' }>(), {
  heading: 'h2',
})
/** The headings of its sections, one level below the item's. */
const subheading = computed(() => (props.heading === 'h2' ? 'h3' : 'h4'))

function readings(list: readonly string[]): readonly string[] {
  return list.length === 0 ? ['—'] : list.map(formatReading)
}
</script>

<template>
  <div class="relative flex flex-col gap-4">
    <div class="pointer-events-none absolute top-0 right-0 size-20 overflow-hidden rounded-tr-lg">
      <span
        class="absolute top-5 -right-8 w-32 rotate-45 py-0.5 text-center text-ribbon font-semibold text-on-accent"
        :class="item.kind === 'kanji' ? 'bg-ribbon-kanji' : 'bg-ribbon-word'"
      >
        {{ item.kind === 'kanji' ? 'Kanji' : 'Vocabulaire' }}
      </span>
    </div>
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
        <template v-if="item.facet === 'fr_jp'">
          <dt>Question</dt>
          <dd>
            <span aria-hidden="true">Français → japonais</span>
            <span class="sr-only">du français vers le japonais</span>
          </dd>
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
    <section v-if="item.notes.length > 0">
      <component :is="subheading" class="text-lg font-bold text-muted">Notes</component>
      <ul class="mt-1 list-disc pl-5">
        <li v-for="(note, position) in item.notes" :key="position">{{ note }}</li>
      </ul>
    </section>
  </div>
</template>
