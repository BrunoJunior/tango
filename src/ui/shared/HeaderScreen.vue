<script setup lang="ts">
/** A screen opened from the header: its title, then its content right under it (D93). */
defineProps<{ title: string }>()
</script>

<template>
  <h2 class="text-xl font-bold text-accent">{{ title }}</h2>
  <section class="flex flex-col gap-3">
    <slot />
  </section>
</template>
