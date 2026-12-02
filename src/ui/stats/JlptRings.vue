<script setup lang="ts">
import { computed } from 'vue'
import { completionPercent, jlptLevelName, type LevelCompletion } from '../../application/stats.ts'
import {completionOffset} from "@/domain/stats/completion.ts";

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

const rings = computed(() =>
  props.completion.map(({ level, completed, inProgress, mastered, total }, index) => {
    const name = jlptLevelName(level)
    const masteredOffest = -90
    const masteredPercent = completionPercent(mastered, total)
    const completedOffset = completionOffset(masteredOffest, masteredPercent)
    const completedPercent = completionPercent(completed, total)
    const inProgressOffset = completionOffset(completedOffset, completedPercent)
    const inProgressPercent = completionPercent(inProgress, total)
    return {
      name,
      radius: INNER_RADIUS + index * (WIDTH + GAP) + WIDTH / 2,
      inProgressPercent,
      inProgressOffset,
      completedPercent,
      completedOffset,
      masteredPercent,
      masteredOffest,
      tone: TONES[name],
    }
  }),
)
</script>

<template>
  <!-- Hidden from screen readers: the table of the sub-screen the tile opens carries the values. -->
  <div aria-hidden="true" class="flex flex-col gap-3">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="mx-auto block w-full max-w-70">
      <!-- Each ring whole and pale, so that 0 % shows, then filled clockwise from 12 o'clock:
           `pathLength` makes the dash a percent of the ring. -->
      <g v-for="ring in rings" :key="ring.name" fill="none" :stroke-width="WIDTH">
        <circle
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          stroke-opacity="0.16"
        />
        <!-- Mastered kanji will have the 100% opacity. -->
        <circle
          v-if="ring.masteredPercent > 0"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          pathLength="100"
          :stroke-dasharray="`${ring.masteredPercent} 100`"
          :transform="`rotate(${ring.masteredOffest} ${SIZE / 2} ${SIZE / 2})`"
        />

        <!-- Then we add an offset to display completed percentage with 75% of opacity. -->
        <circle
          v-if="ring.completedPercent > 0"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          pathLength="100"
          :stroke-dasharray="`${ring.completedPercent} 100`"
          :transform="`rotate(${ring.completedOffset} ${SIZE / 2} ${SIZE / 2})`"
          stroke-opacity="0.75"
        />

        <!-- Then we add another offset to display in progress percentage with 50% of opacity. -->
        <circle
          v-if="ring.inProgressPercent > 0"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="ring.radius"
          :class="ring.tone.stroke"
          pathLength="100"
          :stroke-dasharray="`${ring.inProgressPercent} 100`"
          :transform="`rotate(${ring.inProgressOffset} ${SIZE / 2} ${SIZE / 2})`"
          stroke-opacity="0.5"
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
