<script setup lang="ts">
import { computed } from 'vue'
import { referenceLines } from '../../application/stats.ts'

const props = defineProps<{
  /** One value per bar, oldest first; null draws no bar (a gap). */
  values: readonly (number | null)[]
  /** Value at the top of the chart; a count chart takes `countChartMax` so each quarter is whole (D112). */
  max: number
  /** Values are rates, from 0 to 1: the lines read as percentages (« 80 % », « 60 % »…). */
  percent?: boolean
  tone: 'accent' | 'error'
  /** Study day of each value, `YYYY-MM-DD`: the first and last go under the chart. */
  days?: readonly string[]
}>()

// Bar heights in a 100-high view box; a zero still draws a stub, so it differs from a gap (D99).
const HEIGHT = 100
const STUB = 2

const bars = computed(() =>
  props.values.flatMap((value, index) =>
    value === null
      ? []
      : [
          {
            x: index + 0.15,
            height: Math.max(STUB, (value / props.max) * HEIGHT),
            zero: value === 0,
          },
        ],
  ),
)

// Solid at the top and the middle, dashed at the quarters (D112).
const lines = computed(() =>
  referenceLines(props.max, props.percent ? 'percent' : 'count').map(({ share, text }) => ({
    y: HEIGHT * (1 - share),
    dashed: share === 0.75 || share === 0.25,
    text,
  })),
)

const axisDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
/** First and last day under the chart. */
const range = computed(() =>
  props.days
    ? [props.days[0], props.days.at(-1)].map((day) =>
        day ? axisDate.format(new Date(`${day}T12:00`)) : '',
      )
    : null,
)
</script>

<template>
  <!-- Hidden from screen readers: the table of the sub-screen the tile opens carries the values
       (D110). Labels in HTML beside the stretched drawing, which would distort SVG text, each on its
       line, its row a quarter of the drawing's height; a fixed label column so the drawings of
       stacked tiles start at the same x (D112). -->
  <div aria-hidden="true" class="grid grid-cols-[2.5rem_1fr] gap-x-2 pt-2.5">
    <p class="grid h-24 grid-rows-4 text-right text-axis text-muted tabular-nums">
      <span v-for="line in lines" :key="line.y" class="-translate-y-1/2 self-start">{{
        line.text
      }}</span>
    </p>
    <svg
      :viewBox="`0 0 ${values.length} ${HEIGHT}`"
      preserveAspectRatio="none"
      class="block h-24 w-full overflow-visible"
    >
      <!-- Behind the bars; a stroke and dashes in screen pixels, despite the stretched view box. The
           SVG overflows so that the top line's stroke, centred on y = 0, is not half clipped. -->
      <line
        v-for="line in lines"
        :key="line.y"
        x1="0"
        :x2="values.length"
        :y1="line.y"
        :y2="line.y"
        vector-effect="non-scaling-stroke"
        :stroke-dasharray="line.dashed ? '4 3' : undefined"
        class="stroke-border/50"
      />
      <!-- The base, solid, without a value (D114). -->
      <line
        x1="0"
        :x2="values.length"
        :y1="HEIGHT"
        :y2="HEIGHT"
        vector-effect="non-scaling-stroke"
        class="stroke-border/50"
      />
      <rect
        v-for="bar in bars"
        :key="bar.x"
        :x="bar.x"
        :y="HEIGHT - bar.height"
        width="0.7"
        :height="bar.height"
        :class="bar.zero ? 'fill-border' : tone === 'error' ? 'fill-error' : 'fill-accent'"
      />
    </svg>
    <p v-if="range" class="col-start-2 flex justify-between text-axis text-muted">
      <span v-for="(text, index) in range" :key="index">{{ text }}</span>
    </p>
  </div>
</template>
