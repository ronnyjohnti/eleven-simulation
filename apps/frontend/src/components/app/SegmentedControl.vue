<template>
  <div class="flex items-center gap-1 rounded-xl bg-surface-container p-1" role="group">
    <button
      v-for="option in options"
      :key="option.id"
      type="button"
      class="flex-auto min-w-0 truncate px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      :class="
        modelValue === option.id
          ? 'bg-primary text-on-primary'
          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
      "
      :aria-pressed="modelValue === option.id"
      :title="option.title"
      @click="$emit('update:modelValue', option.id)"
    >
      {{ option.label }}
      <span
        v-if="option.badge"
        class="ml-1 inline-grid place-items-center min-w-4 h-4 px-1 rounded-full bg-tertiary-container text-on-tertiary text-[10px]"
        >{{ option.badge }}</span
      >
    </button>
  </div>
</template>

<script setup lang="ts" generic="Id extends string">
defineProps<{
  options: { id: Id; label: string; title?: string; badge?: number }[]
  /** Without a match, no option is marked. */
  modelValue: Id | undefined
}>()

defineEmits<{ 'update:modelValue': [id: Id] }>()
</script>
