<template>
  <ol class="grid grid-cols-3 gap-2">
    <li v-for="(step, index) in steps" :key="step">
      <button
        type="button"
        class="w-full pt-2 border-t-4 text-left text-xs sm:text-sm font-semibold transition-colors enabled:cursor-pointer"
        :class="
          index <= current
            ? 'border-primary text-on-surface'
            : 'border-surface-container-highest text-on-surface-variant'
        "
        :disabled="index >= current"
        :aria-current="index === current ? 'step' : undefined"
        @click="$emit('select', index)"
      >
        {{ index + 1 }}. {{ step }}
      </button>
    </li>
  </ol>
</template>

<script setup lang="ts">
defineProps<{ steps: string[]; current: number }>()
defineEmits<{ select: [index: number] }>()
</script>
