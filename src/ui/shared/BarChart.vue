<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** One value per bar, oldest first; null draws no bar (a gap). */
  values: readonly (number | null)[]
  /** Value at the top of the chart. */
  max: number
  /** Axis hint for `max`: « 42 », « 100 % ». */
  maxText: string
  tone: 'accent' | 'error'
  /** Study day of each value, `YYYY-MM-DD`: the first and last go under the chart. */
  days?: readonly string[]
  /** Header of the value column of the table. */
  column?: string
  /** Text of each value in the table, shown with the days. */
  texts?: readonly string[]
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

const axisDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const tableDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

function date(day: string): Date {
  return new Date(`${day}T12:00`)
}

/** First and last day under the chart. */
const range = computed(() =>
  props.days
    ? [props.days[0], props.days.at(-1)].map((day) => (day ? axisDate.format(date(day)) : ''))
    : null,
)
</script>

<template>
  <div>
    <!-- The table below, or the screen's own, carries the values: the drawing is hidden from
         screen readers. -->
    <div aria-hidden="true">
      <p class="text-axis text-muted">{{ maxText }}</p>
      <svg
        :viewBox="`0 0 ${values.length} ${HEIGHT}`"
        preserveAspectRatio="none"
        class="block h-24 w-full"
      >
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
    <details v-if="days && texts" class="mt-2">
      <summary class="cursor-pointer">Voir les valeurs</summary>
      <table class="mt-2 w-full">
        <thead>
          <tr>
            <th scope="col" class="text-left">Jour</th>
            <th scope="col" class="text-right">{{ column }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(day, index) in days" :key="day">
            <th scope="row" class="text-left font-normal">{{ tableDate.format(date(day)) }}</th>
            <td class="text-right">{{ texts[index] }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>
