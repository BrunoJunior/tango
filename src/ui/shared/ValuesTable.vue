<script setup lang="ts">
/** The values of a chart, one row each: the text alternative of its drawing (D110). */
defineProps<{
  /** Headers of the label column and of the value column. */
  headers: readonly [string, string]
  /** Label and value of each row, in the chart's order. */
  rows: readonly (readonly [string, string])[]
}>()
</script>

<template>
  <table class="w-full">
    <thead>
      <tr>
        <th scope="col" class="text-left">{{ headers[0] }}</th>
        <th scope="col" class="text-right">{{ headers[1] }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="([label, value], index) in rows" :key="index">
        <th scope="row" class="text-left font-normal">{{ label }}</th>
        <td class="text-right">{{ value }}</td>
      </tr>
    </tbody>
  </table>
</template>
