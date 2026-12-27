<template>
  <div class="grid gap-3" :style="{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }" role="radiogroup" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.id"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.id"
      class="flex items-center gap-2.5 p-3 rounded-lg border text-left text-sm font-semibold text-on-surface transition-colors cursor-pointer"
      :class="
        modelValue === option.id
          ? 'border-primary bg-primary/10'
          : 'border-outline-variant/30 bg-surface-container hover:border-primary/60'
      "
      @click="$emit('update:modelValue', option.id)"
    >
      <span
        class="material-symbols-outlined text-[20px]"
        :class="modelValue === option.id ? 'text-primary' : 'text-on-surface-variant'"
      >
        {{ option.icon }}
      </span>
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="Id extends string">
defineProps<{
  label: string
  options: { id: Id; label: string; icon: string }[]
  modelValue: Id | null
}>()
defineEmits<{ 'update:modelValue': [id: Id] }>()
</script>
