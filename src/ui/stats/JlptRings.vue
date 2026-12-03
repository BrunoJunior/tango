<script setup lang="ts">
import { computed } from 'vue'
import {
  jlptLevelName,
  ringBounds,
  type LevelCompletion,
  type RingBounds,
} from '../../application/stats.ts'

const props = defineProps<{
  /** Completion of each level, N5 first: N5 is the inner ring, « Extra » the outer one. */
  completion: readonly LevelCompletion[]
}>()

// Whole class names, so that Tailwind finds them (D119); a level without a tone does not compile.
const TONES: Readonly<
  Record<ReturnType<typeof jlptLevelName>, { stroke: string; swatch: string }>
> = {
  N5: { stroke: 'stroke-jlpt-n5', swatch: 'bg-jlpt-n5' },
  N4: { stroke: 'stroke-jlpt-n4', swatch: 'bg-jlpt-n4' },
  N3: { stroke: 'stroke-jlpt-n3', swatch: 'bg-jlpt-n3' },
  N2: { stroke: 'stroke-jlpt-n2', swatch: 'bg-jlpt-n2' },
  N1: { stroke: 'stroke-jlpt-n1', swatch: 'bg-jlpt-n1' },
  Extra: { stroke: 'stroke-jlpt-extra', swatch: 'bg-jlpt-extra' },
}

// A 280 view box: rings 16 wide, 3 apart, the inner one from a radius of 24.
const SIZE = 280
const INNER_RADIUS = 24
const WIDTH = 16
const GAP = 3

// Most opaque first: mastered, known, then in progress kanji (D124).
const MASTERED_OPACITY = 1
const KNOWN_OPACITY = 0.75
const IN_PROGRESS_OPACITY = 0.5

/** One shade of a ring, named by the status of its kanji. */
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

const rings = computed(() =>
  props.completion.map((levelCompletion, index) => {
    const name = jlptLevelName(levelCompletion.level)
    return {
      name,
      radius: INNER_RADIUS + index * (WIDTH + GAP) + WIDTH / 2,
      segments: segments(ringBounds(levelCompletion)),
      tone: TONES[name],
    }
  }),
)
</script>

<template>
  <!-- Hidden from screen readers: the table of the sub-screen the tile opens carries the values. -->
  <div aria-hidden="true" class="flex flex-col gap-3">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="mx-auto block w-full max-w-70">
      <!-- Each ring whole and pale, so that 0 % shows, then filled clockwise from 12 o'clock, one
           dash per shade: `pathLength` makes the dash and its offset percents of the ring. -->
      <g v-for="ring in rings" :key="ring.name" fill="none" :stroke-width="WIDTH">
        <circle
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          stroke-opacity="0.16"
        />
        <circle
          v-for="segment in ring.segments"
          :key="segment.status"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          :stroke-opacity="segment.opacity"
          pathLength="100"
          :stroke-dasharray="`${segment.end - segment.start} 100`"
          :stroke-dashoffset="-segment.start"
          :transform="`rotate(-90 ${SIZE / 2} ${SIZE / 2})`"
        />
      </g>
    </svg>
    <!-- One line at 320 px; a larger system text size wraps it between levels, never inside one. -->
    <p
      class="mx-auto flex w-full max-w-70 flex-wrap justify-evenly gap-x-1.5 gap-y-1 text-axis text-muted"
    >
      <span
        v-for="ring in rings"
        :key="ring.name"
        class="inline-flex items-center gap-1 whitespace-nowrap"
      >
        <span class="size-2.5 rounded-full" :class="ring.tone.swatch"></span>{{ ring.name }}
      </span>
    </p>
  </div>
</template>
