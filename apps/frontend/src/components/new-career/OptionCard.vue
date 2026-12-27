<template>
  <button
    type="button"
    role="radio"
    :aria-checked="selected"
    class="flex flex-col items-start gap-2 p-5 rounded-xl border text-left transition-colors cursor-pointer"
    :class="
      selected
        ? 'border-primary bg-primary/10'
        : 'border-outline-variant/30 bg-surface-container-low hover:border-primary/60'
    "
  >
    <span
      class="material-symbols-outlined text-[28px]"
      :class="selected ? 'text-primary' : 'text-on-surface-variant'"
    >
      {{ icon }}
    </span>
    <span class="font-headline-sm text-base text-on-surface">{{ title }}</span>
    <span class="text-sm text-on-surface-variant"><slot /></span>
  </button>
</template>

<script setup lang="ts">
defineProps<{ icon: string; title: string; selected: boolean }>()
</script>
