<template>
  <section
    class="bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm p-4 flex flex-col gap-3 min-w-0"
  >
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="flex items-center gap-2 font-headline-sm text-base text-on-surface min-w-0">
        <span class="material-symbols-outlined text-[20px] text-primary">{{ icon }}</span>
        <span class="truncate">{{ title }}</span>
      </h2>
      <slot name="action" />
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string; icon: string }>()
</script>
