<template>
  <div
    class="bg-surface-container-low p-4 rounded-xl flex items-center justify-between gap-3 shadow-sm border border-outline-variant/15"
  >
    <div class="flex flex-col min-w-0">
      <span
        class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold truncate"
      >
        {{ label }}
      </span>
      <span class="font-headline-md text-xl text-on-surface font-bold mt-1 truncate">
        <slot>{{ value }}</slot>
      </span>
      <span v-if="hint" class="font-label-xs text-[11px] text-on-surface-variant mt-0.5 line-clamp-2">
        {{ hint }}
      </span>
    </div>
    <div
      class="w-10 h-10 rounded-xl bg-surface-container-highest hidden sm:flex items-center justify-center text-primary shrink-0"
    >
      <span class="material-symbols-outlined text-[22px]">{{ icon }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string; icon: string; value?: string | number; hint?: string }>()
</script>
