<script setup lang="ts" generic="T">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { drawnRows, packRows, rowOf, squareRows, type GridRow } from './grid-rows.ts'

/**
 * The squares or word buttons of a completion grid, only the rows near the viewport drawn (D148):
 * a grid has up to 2 000 items, far too many elements for the EcoIndex (D147). Paddings stand for
 * the rows above and below, so that the page keeps its height and scrolls as if all were drawn.
 */
const props = defineProps<{
  items: readonly T[]
  /** Words: the text of each item, measured to pack the rows; without it, kanji squares. */
  wordText?: (item: T) => string
  wordLang?: string
  /** The item to focus once drawn, back from its sheet (D133); -1 or none: no focus. */
  focusIndex?: number
}>()
defineSlots<{ default(props: { item: T }): unknown }>()

/** Rows drawn beyond each edge of the viewport, so that a scroll does not show them empty. */
const MARGIN_PX = 200

const grid = ref<HTMLElement | null>(null)
const rows = shallowRef<readonly GridRow[]>([])
const first = ref(0)
const last = ref(-1)

/** The items of the drawn rows, from the index of the first, and the heights of the others. */
const drawn = computed(() => {
  const bottom = (row: GridRow | undefined) => (row ? row.top + row.height : 0)
  const height = bottom(rows.value.at(-1))
  const top = rows.value[first.value]
  if (!top || first.value > last.value) return { start: 0, items: [], above: height, below: 0 }
  const end = rows.value[last.value + 1]?.start ?? props.items.length
  return {
    start: top.start,
    items: props.items.slice(top.start, end),
    above: top.top,
    below: height - bottom(rows.value[last.value]),
  }
})

/** The width and height of each word button, measured on hidden copies, all in one layout. */
function wordSizes(element: HTMLElement, wordText: (item: T) => string) {
  const probes = document.createElement('div')
  probes.className = 'invisible absolute inset-x-0 top-0'
  if (props.wordLang) probes.lang = props.wordLang
  for (const item of props.items) {
    const probe = document.createElement('span')
    probe.className = 'absolute w-max max-w-full min-h-11 px-3'
    probe.textContent = wordText(item)
    probes.append(probe)
  }
  element.append(probes)
  const sizes = Array.from(probes.children, (probe) => {
    const { width, height } = probe.getBoundingClientRect()
    return { width, height }
  })
  probes.remove()
  return sizes
}

function drawVisibleRows(): void {
  if (!grid.value) return
  const top = grid.value.getBoundingClientRect().top
  const band = drawnRows(rows.value, -top - MARGIN_PX, innerHeight - top + MARGIN_PX)
  first.value = band.first
  last.value = band.last
}

let width = -1
// shortcut: laid out again on a width change only; a text size changed on the open screen keeps
// the old word heights until it is reopened. Upgrade if text sizes change while a grid is open.
function layOut(): void {
  const element = grid.value
  if (!element || element.clientWidth === width) return
  width = element.clientWidth
  const gap = parseFloat(getComputedStyle(element).rowGap)
  rows.value = props.wordText
    ? packRows(wordSizes(element, props.wordText), width, gap)
    : squareRows(props.items.length, width, gap)
  drawVisibleRows()
  // The grids of a screen lay out in the same tick: draw again once the others' paddings move this one.
  void nextTick(drawVisibleRows)
}

/** Scrolls the item into the middle of the viewport, draws its row, then focuses it. */
async function focusItem(index: number): Promise<void> {
  // Once the grids above have their height: they lay out in the same tick.
  await nextTick()
  const row = rows.value[rowOf(rows.value, index)]
  if (!grid.value || !row || index >= props.items.length) return
  const { top, height } = row
  scrollBy(0, grid.value.getBoundingClientRect().top + top + height / 2 - innerHeight / 2)
  drawVisibleRows()
  await nextTick()
  ;(grid.value.children[index - drawn.value.start] as HTMLElement | undefined)?.focus()
}

const resizes = new ResizeObserver(layOut)
onMounted(() => {
  if (!grid.value) return
  layOut()
  if (props.focusIndex !== undefined && props.focusIndex >= 0) void focusItem(props.focusIndex)
  resizes.observe(grid.value)
  addEventListener('scroll', drawVisibleRows, { passive: true })
  // The observer sees width changes only; a taller viewport needs more rows too.
  addEventListener('resize', drawVisibleRows)
})
onBeforeUnmount(() => {
  resizes.disconnect()
  removeEventListener('scroll', drawVisibleRows)
  removeEventListener('resize', drawVisibleRows)
})
</script>

<template>
  <!-- Squares: as many columns as 44 px squares fit, stretched to the full width (D133). Relative:
       the hidden copy of a word button takes the grid width at most. -->
  <div
    ref="grid"
    class="relative gap-1"
    :class="wordText ? 'flex flex-wrap' : 'grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))]'"
    :style="{ paddingTop: `${drawn.above}px`, paddingBottom: `${drawn.below}px` }"
  >
    <!-- Keyed by index in the grid: a drawn item keeps its element, and its focus, on a scroll. -->
    <template v-for="(item, index) in drawn.items" :key="drawn.start + index">
      <slot :item="item" />
    </template>
  </div>
</template>
