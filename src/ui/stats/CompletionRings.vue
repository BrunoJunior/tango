<script setup lang="ts">
import { computed } from 'vue'
import {
  completionPercent,
  ringBounds,
  type GroupCompletion,
  type RingBounds,
} from '../../application/stats.ts'
import type { Tone } from '../shared/tones.ts'

const props = defineProps<{
  /** One ring per group, the first one inner: a JLPT level (D119) or a facet (D125). */
  groups: readonly { name: string; tone: Tone; completion: GroupCompletion }[]
}>()

// A 280 view box: rings 3 apart, from a hole of radius 24 to an outer radius of 135.
const SIZE = 280
const INNER_RADIUS = 24
const OUTER_RADIUS = 135
const GAP = 3

// Most opaque first: mastered, known, then in progress items (D124).
const MASTERED_OPACITY = 1
const KNOWN_OPACITY = 0.75
const IN_PROGRESS_OPACITY = 0.5

/** One shade of a ring, named by the status of its items. */
interface Segment {
  readonly status: keyof RingBounds
  readonly start: number
  readonly end: number
  readonly opacity: number
}

/** The non-empty shades, each from where the previous one ends. */
function segments(bounds: RingBounds): Segment[] {
  const all: Segment[] = [
    { status: 'mastered', start: 0, end: bounds.mastered, opacity: MASTERED_OPACITY },
    { status: 'known', start: bounds.mastered, end: bounds.known, opacity: KNOWN_OPACITY },
    {
      status: 'inProgress',
      start: bounds.known,
      end: bounds.inProgress,
      opacity: IN_PROGRESS_OPACITY,
    },
  ]
  return all.filter(({ start, end }) => end > start)
}

/** The point of a ring at `percent` of a turn, clockwise from 12 o'clock. */
function point(radius: number, percent: number): string {
  const angle = (percent / 50) * Math.PI
  return `${SIZE / 2 + radius * Math.sin(angle)} ${SIZE / 2 - radius * Math.cos(angle)}`
}

/** A shade as an arc, in two halves so that a whole ring draws too. */
function arc(radius: number, { start, end }: Segment): string {
  const half = `A ${radius} ${radius} 0 0 1`
  const middle = point(radius, (start + end) / 2)
  return `M ${point(radius, start)} ${half} ${middle} ${half} ${point(radius, end)}`
}

// The rings share the room between the hole and the outer radius: every drawing fills its tile,
// whatever its number of rings (D125). Six rings are 16 wide, four 25.5.
const width = computed(
  () => (OUTER_RADIUS - INNER_RADIUS - GAP * (props.groups.length - 1)) / props.groups.length,
)

const rings = computed(() =>
  props.groups.map(({ name, tone, completion }, index) => ({
    name,
    tone,
    radius: INNER_RADIUS + index * (width.value + GAP) + width.value / 2,
    segments: segments(ringBounds(completion)),
  })),
)

/** Completion of all the groups' items together, from their summed counts, not their percents (D141). */
const totalPercent = computed(() => {
  const completions = props.groups.map(({ completion }) => completion)
  const sum = (count: (completion: GroupCompletion) => number) =>
    completions.reduce((total, completion) => total + count(completion), 0)
  return completionPercent(
    sum(({ known, mastered }) => known + mastered),
    sum(({ total }) => total),
  )
})
</script>

<template>
  <!-- Hidden from screen readers: the table of the sub-screen the tile opens carries the values. -->
  <div aria-hidden="true" class="flex flex-col gap-3">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="mx-auto block w-full max-w-70">
      <!-- Each ring whole and pale, so that 0 % shows, then filled clockwise from 12 o'clock, one
           arc per shade. Not dashes on the circle: Chrome on Android draws a skewed spur where a
           dash ends at a quarter of the circle, as at 75 % (D140). -->
      <g v-for="ring in rings" :key="ring.name" fill="none" :stroke-width="width">
        <circle
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          stroke-opacity="0.16"
        />
        <path
          v-for="segment in ring.segments"
          :key="segment.status"
          :d="arc(ring.radius, segment)"
          :class="ring.tone.stroke"
          :stroke-opacity="segment.opacity"
        />
      </g>
      <!-- In user units, so that it scales with the drawing and "100" always fits the hole of 48. -->
      <text
        :x="SIZE / 2"
        :y="SIZE / 2"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="20"
        class="fill-ink font-bold"
      >
        {{ totalPercent }}
      </text>
    </svg>
    <!-- One line at 320 px, the facet legend with 5 px to spare at this gap; a larger system text
         size wraps it between groups, never inside one. -->
    <p
      class="mx-auto flex w-full max-w-70 flex-wrap justify-evenly gap-x-1 gap-y-1 text-axis text-muted"
    >
      <span
        v-for="ring in rings"
        :key="ring.name"
        class="inline-flex items-center gap-1 whitespace-nowrap"
      >
        <span class="size-2.5 rounded-full" :class="ring.tone.background"></span>{{ ring.name }}
      </span>
    </p>
  </div>
</template>
