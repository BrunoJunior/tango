<script setup lang="ts">
/**
 * The app's button: `primary` filled with the accent, `choice` (a multiple choice answer) lighter.
 * `type`, `disabled` and listeners fall through to the `button`; `aria-disabled` looks disabled but
 * keeps the focus (D145).
 */
defineProps<{ variant?: 'primary' | 'choice' }>()
</script>

<template>
  <button
    class="min-h-13 rounded-control border-2 px-4 py-2 text-lg shadow-soft transition duration-150 ease-out motion-safe:not-disabled:not-aria-disabled:active:scale-98 disabled:opacity-50 aria-disabled:opacity-50 motion-reduce:transition-none"
    :class="[
      variant === 'primary'
        ? 'border-accent bg-accent text-on-accent'
        : 'border-border bg-field text-accent',
      variant === 'choice' ? 'font-medium' : 'font-semibold',
    ]"
  >
    <slot />
  </button>
</template>
