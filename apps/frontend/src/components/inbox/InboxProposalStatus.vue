<template>
  <div
    role="status"
    class="p-4 rounded-xl border flex items-center gap-3"
    :class="style.box"
  >
    <span class="material-symbols-outlined text-[24px]" :class="style.text">{{ style.icon }}</span>
    <div class="flex flex-col">
      <strong class="text-sm" :class="style.text">
        {{ t(`inbox.proposalStatus.${status}Title`) }}
      </strong>
      <span class="text-xs text-on-surface-variant">
        {{ description || t(`inbox.proposalStatus.${status}Desc`) }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const STYLES = {
  accepted: { icon: 'check_circle', text: 'text-primary', box: 'bg-primary/10 border-primary/30' },
  rejected: { icon: 'cancel', text: 'text-error', box: 'bg-error/10 border-error/30' },
  countered: {
    icon: 'hourglass_top',
    text: 'text-secondary',
    box: 'bg-secondary/10 border-secondary/30',
  },
} as const

const props = defineProps<{ status: keyof typeof STYLES; description?: string }>()

const { t } = useI18n()
const style = computed(() => STYLES[props.status])
</script>
