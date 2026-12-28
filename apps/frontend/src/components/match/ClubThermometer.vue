<template>
  <div
    class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-3"
  >
    <span class="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
      {{ t('match.clubThermometer') }}
    </span>
    <div v-for="row in rows" :key="row.key" class="flex flex-col gap-1">
      <div class="flex justify-between font-data text-[11px]">
        <span class="text-on-surface">{{ t(`match.${row.key}`) }}</span>
        <span class="font-bold text-on-surface">{{ Math.round(row.value) }}{{ row.unit }}</span>
      </div>
      <MeterBar :value="row.value" :max="100" :level="boardStatus(row.value)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { liveQuery } from 'dexie'
import { boardOf, boardStatus, managerReputationOf } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'

const { t } = useI18n()
const saveStore = useSaveStore()
const clubId = saveStore.currentSave?.playerClubId ?? ''

// The match and the press conference change the morale while this is on the screen
const morale = ref(0)
const subscription = liveQuery(() => playersRepo.getByClubId(clubId)).subscribe((squad) => {
  const total = squad.reduce((sum, player) => sum + player.morale, 0)
  morale.value = squad.length > 0 ? total / squad.length : 0
})
onUnmounted(() => subscription.unsubscribe())

const rows = computed(() => {
  const status = saveStore.currentSave?.manager ?? {}
  return [
    { key: 'boardTrust', value: boardOf(status, clubId).confidence, unit: '%' },
    { key: 'squadMorale', value: morale.value, unit: '%' },
    {
      key: 'managerReputation',
      value: managerReputationOf(status, saveStore.playerClub ?? undefined),
      unit: '',
    },
  ]
})
</script>
