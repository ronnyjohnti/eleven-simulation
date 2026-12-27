<template>
  <button
    type="button"
    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    :class="TONES[tone]"
  >
    <span class="material-symbols-outlined text-[16px]">{{ icon }}</span>
    <slot />
  </button>
</template>

<script setup lang="ts">
type Tone = 'primary' | 'neutral' | 'danger'

const TONES: Record<Tone, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-90',
  neutral: 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest',
  danger: 'text-error hover:bg-error/10',
}

withDefaults(defineProps<{ icon: string; tone?: Tone }>(), { tone: 'neutral' })
</script>
