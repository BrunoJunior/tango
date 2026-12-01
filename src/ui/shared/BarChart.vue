<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** One value per bar, oldest first; null draws no bar (a gap). */
  values: readonly (number | null)[]
  /** Bar places across the chart, the values filling the last ones; one per value by default. */
  places?: number
  /** Value at the top of the chart. */
  max: number
  /** Axis hint for `max`: « 42 », « 100 % ». */
  maxText: string
  tone: 'accent' | 'error'
  /** Hints under the chart, spread from its left to its right end: « 1 nov. », « 30 nov. ». */
  range?: readonly string[]
  /** Header of the label column of the table: « Jour ». */
  labelColumn?: string
  /** Label of each value in the table: « lun. 30 nov. »; no table without labels. */
  labels?: readonly string[]
  /** Header of the value column of the table. */
  column?: string
  /** Text of each value in the table. */
  texts?: readonly string[]
}>()

// Bar heights in a 100-high view box; a zero still draws a stub, so it differs from a gap (D99).
const HEIGHT = 100
const STUB = 2

const width = computed(() => props.places ?? props.values.length)

const bars = computed(() => {
  const first = width.value - props.values.length
  return props.values.flatMap((value, index) =>
    value === null
      ? []
      : [
          {
            x: first + index + 0.15,
            height: Math.max(STUB, (value / props.max) * HEIGHT),
            zero: value === 0,
          },
        ],
  )
})
</script>

<template>
  <div>
    <!-- The table below, or the screen's own, carries the values: the drawing is hidden from
         screen readers. -->
    <div aria-hidden="true">
      <p class="text-axis text-muted">{{ maxText }}</p>
      <svg :viewBox="`0 0 ${width} ${HEIGHT}`" preserveAspectRatio="none" class="block h-24 w-full">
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
      <p v-if="range" class="flex justify-between text-axis text-muted">
        <span v-for="(text, index) in range" :key="index">{{ text }}</span>
      </p>
    </div>
    <details v-if="labels && texts" class="mt-2">
      <summary class="cursor-pointer">Voir les valeurs</summary>
      <table class="mt-2 w-full">
        <thead>
          <tr>
            <th scope="col" class="text-left">{{ labelColumn }}</th>
            <th scope="col" class="text-right">{{ column }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(label, index) in labels" :key="index">
            <th scope="row" class="text-left font-normal">{{ label }}</th>
            <td class="text-right">{{ texts[index] }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>
