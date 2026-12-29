<template>
  <section class="flex flex-col gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/15">
    <h3 class="text-sm font-bold text-on-surface">{{ t('inbox.status.title') }}</h3>
    <div v-if="about === 'board'" class="flex flex-col gap-2">
      <div class="flex items-end justify-between gap-3">
        <span class="text-xs text-on-surface-variant">
          {{ t('finances.board.title') }} • {{ t(`finances.board.status.${status}`) }}
        </span>
        <strong class="font-data-mono text-2xl leading-none text-on-surface">{{ confidence }}%</strong>
      </div>
      <MeterBar :value="confidence" :max="100" :level="status" />
    </div>
    <dl v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div v-for="item in money" :key="item.label">
        <dt class="text-xs text-on-surface-variant">{{ item.label }}</dt>
        <dd class="font-data-mono text-lg font-bold" :class="item.isBad ? 'text-error' : 'text-on-surface'">
          {{ item.value }}
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import { boardOf, boardStatus } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

/** How the club stands today in what the message talks about. */
const props = defineProps<{ about: 'board' | 'money'; club: Club }>()

const { t } = useI18n()
const saveStore = useSaveStore()

const confidence = computed(() =>
  Math.round(boardOf(saveStore.currentSave?.manager ?? {}, props.club.id).confidence),
)
const status = computed(() => boardStatus(confidence.value))
const money = computed(() => {
  const { balance, weeklyWage } = props.club.finances
  return [
    { label: t('topHeader.balance'), value: formatMoney(balance), isBad: balance < 0 },
    { label: t('finances.kpis.wages'), value: formatMonthlyWage(weeklyWage), isBad: false },
  ]
})
</script>
