<template>
  <section v-if="message.options?.length" class="flex flex-col gap-3">
    <h3 class="text-sm font-bold text-on-surface">
      {{
        t(
          message.selectedOptionId
            ? 'dashboard.inboxDialog.responseRecorded'
            : 'dashboard.inboxDialog.chooseResponse',
        )
      }}
    </h3>
    <div v-if="!message.selectedOptionId" class="flex flex-col gap-2">
      <button
        v-for="option in message.options"
        :key="option.id"
        type="button"
        class="flex items-center gap-3 w-full text-left p-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 hover:border-primary/40 text-sm text-on-surface transition-colors cursor-pointer"
        @click="$emit('select', option)"
      >
        <span class="material-symbols-outlined text-[20px] text-secondary">
          {{ iconOf(option) }}
        </span>
        <span class="flex-1">{{ optionLabel(option) }}</span>
        <span class="material-symbols-outlined text-[18px] text-outline">chevron_right</span>
      </button>
    </div>
    <div
      v-else-if="selected"
      class="flex gap-3 p-4 rounded-xl bg-primary/10 border border-primary/25"
    >
      <span class="material-symbols-outlined text-[20px] text-primary">{{ iconOf(selected) }}</span>
      <div class="flex flex-col gap-1">
        <p class="text-sm font-bold text-primary">{{ optionLabel(selected) }}</p>
        <p class="text-sm text-on-surface-variant">{{ optionResponse(selected) }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { InboxMessage, InboxOption } from '@eleven/shared-types'
import { optionLabel, optionResponse } from '@/utils/gameText'

/** What the manager may answer to a message, and what came of it. */
const props = defineProps<{ message: InboxMessage }>()
defineEmits<{ select: [option: InboxOption] }>()

const { t } = useI18n()

const ICONS: Record<string, string> = {
  bold: 'local_fire_department',
  attack: 'local_fire_department',
  calm: 'shield',
  defend: 'shield',
  evasive: 'volume_off',
  silent: 'volume_off',
  promise: 'handshake',
  demand: 'fitness_center',
  sell: 'sell',
}
/** The key of the answer says its kind: "….bold" or "….promise.label". */
function iconOf(option: InboxOption): string {
  const parts = option.text?.label.key.split('.') ?? []
  return parts.map((part) => ICONS[part]).find(Boolean) ?? 'chat'
}

const selected = computed(() =>
  props.message.options?.find(({ id }) => id === props.message.selectedOptionId),
)
</script>
