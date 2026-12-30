<script setup lang="ts" generic="T extends { readonly cardKey: string }">
import { defineComponent, nextTick, ref, useTemplateRef, watch } from 'vue'
import AppButton from './AppButton.vue'

/**
 * Sheets browsed one at a time, right to left (D98): « Précédent », the position, « Suivant », then
 * a strip of native horizontal scroll. Each sheet goes in the slot. `beforeLeave` runs before a
 * button moves away from the sheet in view; false keeps it there. When `items` shrinks, the sheet
 * in view is the one that took the place of the removed one, or the previous one at the end (D132).
 */
const props = defineProps<{
  items: readonly T[]
  label: string
  beforeLeave?: (item: T) => Promise<boolean>
}>()
defineSlots<{ default(props: { item: T }): unknown }>()

/** Index of the sheet in view. */
const position = ref(0)
/** Waiting for `beforeLeave`: a second tap would run it again. */
const leaving = ref(false)
const sheets = useTemplateRef<HTMLElement>('sheets')

/** Wraps a sheet's slot: `KeepAlive` keeps only a component, with the note typed in it. */
const Sheet = defineComponent(
  (_props, { slots }) =>
    () =>
      slots.default?.(),
)

watch(
  () => props.items.length,
  async (length, before) => {
    if (length >= before) return
    position.value = Math.min(position.value, Math.max(length - 1, 0))
    // The strip is shorter once drawn: without this, a browser that keeps its scroll offset would
    // leave the position pointing at a sheet that is not in view.
    await nextTick()
    const strip = sheets.value
    strip?.scrollTo({ left: position.value * strip.clientWidth, behavior: 'instant' })
  },
)

/** Only the sheet in view and its neighbours are drawn: a swipe never shows an empty one (D122). */
function isNear(index: number): boolean {
  return Math.abs(index - position.value) <= 1
}

// One sheet per snap point, each as wide as the strip. Read once the scroll settles: midway, it
// would undo the position a second quick tap on a button builds on.
function onScrollEnd(): void {
  const strip = sheets.value
  // Zero wide while hidden: no position to read.
  if (strip?.clientWidth) position.value = Math.round(strip.scrollLeft / strip.clientWidth)
}

/** Puts the focus on the strip, for a screen whose focused sheet button was just removed. */
function focus(): void {
  sheets.value?.focus()
}
defineExpose({ focus })

async function show(index: number): Promise<void> {
  // Held, not disabled, while leaving: the focus would fall back to the page (D145).
  if (leaving.value) return
  const current = props.items[position.value]
  if (props.beforeLeave && current) {
    leaving.value = true
    const left = await props.beforeLeave(current).finally(() => (leaving.value = false))
    if (!left) return
  }
  // Set at once: a second tap during the smooth scroll moves one sheet further.
  position.value = index
  const strip = sheets.value
  strip?.scrollTo({ left: index * strip.clientWidth, behavior: 'smooth' })
}
</script>

<template>
  <!-- Narrower than 20rem (320 px screen, or large text size), the position goes on its own line
       above the buttons; « Suivant » stays on the right, even alone on its line (D144). On one line,
       the position's auto margin shares the free space with « Suivant »'s: centered between them. -->
  <div class="@container flex flex-wrap items-center justify-between gap-3">
    <AppButton
      type="button"
      :disabled="position === 0"
      :aria-disabled="leaving"
      @click="show(position - 1)"
    >
      Précédent
    </AppButton>
    <p
      aria-live="polite"
      class="order-first basis-full text-center @min-[20rem]:order-none @min-[20rem]:ml-auto @min-[20rem]:basis-auto"
    >
      <!-- Announced with its context; shown short, to fit between the buttons (D144, D145). -->
      <span class="sr-only">Fiche {{ position + 1 }} sur {{ items.length }}</span>
      <span aria-hidden="true">{{ position + 1 }} / {{ items.length }}</span>
    </p>
    <AppButton
      class="ml-auto"
      type="button"
      :disabled="position === items.length - 1"
      :aria-disabled="leaving"
      @click="show(position + 1)"
    >
      Suivant
    </AppButton>
  </div>
  <!-- Native scroll snap: swipe or arrow keys, one sheet at a time. Contained, so that the first
       or last sheet never turns a swipe into a browser back or forward. -->
  <div
    ref="sheets"
    role="region"
    :aria-label="label"
    tabindex="0"
    class="flex snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain"
    @scrollend="onScrollEnd"
  >
    <!-- Each sheet keeps its width, drawn or not, for the snap points and the position; one sheet
         per gesture, so a fling never crosses the empty ones (D122). Only the one in view is
         reachable: Tab never lands on a sheet off screen. Kept alive once drawn: a swipe keeps the
         note typed in a sheet (D120). -->
    <div
      v-for="(item, index) in items"
      :key="item.cardKey"
      class="w-full shrink-0 snap-start snap-always"
      :inert="index !== position"
    >
      <KeepAlive>
        <Sheet v-if="isNear(index)"><slot :item="item" /></Sheet>
      </KeepAlive>
    </div>
  </div>
</template>
