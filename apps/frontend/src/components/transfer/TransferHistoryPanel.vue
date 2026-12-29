<template>
  <TransferHistoryTable
    :records="records"
    :get-player-name="getPlayerName"
    :get-club-name="getClubName"
    @view-player="emit('viewPlayer', $event)"
  >
    <template #actions>
      <label class="flex items-center gap-2 text-label-md text-on-surface-variant">
        {{ t('transfers.historyTable.scope') }}
        <select
          v-model="scope"
          class="bg-surface-container-highest border border-outline-variant rounded px-2 py-1 text-on-surface"
        >
          <option v-for="option in SCOPES" :key="option" :value="option">
            {{ t(`transfers.historyTable.scopes.${option}`) }}
          </option>
        </select>
      </label>
    </template>
  </TransferHistoryTable>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentSeasonCompetitions } from '@eleven/simulation-engine'
import { useScreenState } from '@/composables/useScreenState'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import TransferHistoryTable from './TransferHistoryTable.vue'

const SCOPES = ['club', 'league', 'all'] as const
type Scope = (typeof SCOPES)[number]

const props = defineProps<{
  initialScope?: string | undefined
  getPlayerName: (id: string) => string
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{ (e: 'viewPlayer', playerId: string): void }>()

const { t } = useI18n()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const scope = useScreenState<Scope>('transfers.scope', () => 'club')
const wantedScope = SCOPES.find((option) => option === props.initialScope)
if (wantedScope) scope.value = wantedScope
const leagueClubIds = ref(new Set<string>())

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return
  const league = currentSeasonCompetitions(await competitionsRepo.getAll()).find(
    ({ type, clubIds }) => type === 'league' && clubIds.includes(clubId),
  )
  leagueClubIds.value = new Set(league?.clubIds ?? [])
})

const records = computed(() => {
  if (scope.value === 'club') return transferStore.history
  if (scope.value === 'all') return transferStore.worldHistory
  return transferStore.worldHistory.filter(
    ({ fromClubId, toClubId }) =>
      leagueClubIds.value.has(fromClubId) || leagueClubIds.value.has(toClubId),
  )
})
</script>
