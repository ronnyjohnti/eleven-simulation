<template>
  <div
    v-if="waiting.length > 0"
    role="alert"
    class="mb-4 flex flex-wrap items-center gap-3 p-3 rounded-lg bg-tertiary-container/15 border border-tertiary-container/40 text-sm text-on-surface"
  >
    <span class="material-symbols-outlined text-tertiary-container">hourglass_bottom</span>
    <span class="flex-1 min-w-60">
      {{ t('transfers.deadline.message', { count: waiting.length }, waiting.length) }}
    </span>
    <RowButton icon="inbox" @click="$emit('open')">{{ t('transfers.deadline.open') }}</RowButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RowButton from '@/components/app/RowButton.vue'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useTransferStore } from '@/stores/useTransferStore'

/** Why the time does not pass, for as long as an offer in its last day has no answer. */
defineEmits<{ open: [] }>()

const { t } = useI18n()
const calendarStore = useCalendarStore()
const transferStore = useTransferStore()

const waiting = computed(() =>
  transferStore.offers.filter(
    ({ id, status }) => status === 'pending' && calendarStore.offersToAnswer.includes(id),
  ),
)
</script>
