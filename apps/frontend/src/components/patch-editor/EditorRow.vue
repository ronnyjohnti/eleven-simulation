<template>
  <div
    class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/15 hover:border-primary/60 transition-colors"
  >
    <span v-if="$slots['icon']" class="w-9 flex justify-center shrink-0"><slot name="icon" /></span>
    <button
      type="button"
      class="flex-1 basis-48 min-w-0 text-left cursor-pointer group"
      @click="$emit('open')"
    >
      <span class="block font-semibold text-sm text-on-surface truncate group-hover:text-primary">
        {{ name }}
      </span>
      <span class="flex flex-wrap items-center gap-x-1.5 text-xs text-on-surface-variant">
        <slot />
      </span>
    </button>
    <slot name="actions" />
    <span class="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
      chevron_right
    </span>
  </div>
</template>

<script setup lang="ts">
defineProps<{ name: string }>()
defineEmits<{ open: [] }>()
</script>
