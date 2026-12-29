<template>
  <div
    role="tablist"
    class="flex items-center gap-2 border-b border-outline-variant pb-px overflow-x-auto select-none"
  >
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.id"
      class="flex items-center gap-2 px-4 py-3 text-label-md font-label-md border-b-2 whitespace-nowrap transition-colors cursor-pointer"
      :class="
        modelValue === tab.id
          ? 'border-primary text-primary bg-surface-container-low/50 rounded-t'
          : 'border-transparent text-on-surface-variant hover:text-on-surface'
      "
      @click="$emit('update:modelValue', tab.id)"
    >
      <span class="material-symbols-outlined text-[18px]">{{ tab.icon }}</span>
      <span>{{ tab.label }}</span>
      <span
        v-if="tab.badge"
        class="grid place-items-center min-w-5 h-5 px-1.5 rounded-full bg-primary text-on-primary text-[11px] font-bold"
      >
        {{ tab.badge }}
      </span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="Id extends string">
defineProps<{
  tabs: { id: Id; label: string; icon: string; badge?: number }[]
  modelValue: Id
}>()

defineEmits<{ 'update:modelValue': [id: Id] }>()
</script>
