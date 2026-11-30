<script setup lang="ts">
/**
 * The app's button: `primary` filled with the accent, `choice` (a multiple choice answer) lighter.
 * `type`, `disabled` and listeners fall through to the `button`.
 */
defineProps<{ variant?: 'primary' | 'choice' }>()
</script>

<template>
  <button
    class="min-h-13 rounded-lg border-2 border-accent px-4 py-2 text-lg disabled:opacity-50"
    :class="[
      variant === 'primary' ? 'bg-accent text-on-accent' : 'bg-surface text-accent',
      variant === 'choice' ? 'font-medium' : 'font-semibold',
    ]"
  >
    <slot />
  </button>
</template>
