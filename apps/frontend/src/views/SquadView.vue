<template>
  <PageShell>
    <header class="squad-header">
      <div>
        <h1 class="page-title">{{ t('squad.title') }}</h1>
        <p class="subtitle">
          {{ sortedPlayers.length }} jogadores · clique no cabeçalho para ordenar
        </p>
      </div>
      <nav class="view-switcher" aria-label="Visões do elenco">
        <button
          v-for="option in views"
          :key="option.id"
          type="button"
          :class="{ active: currentView === option.id }"
          :aria-pressed="currentView === option.id"
          @click="changeView(option.id)"
        >
          {{ option.label }}
        </button>
      </nav>
    </header>

    <div v-if="loading" class="muted">{{ t('common.loading') }}</div>
    <div v-else-if="loadError" class="error" role="alert">{{ loadError }}</div>
    <div v-else-if="sortedPlayers.length === 0" class="muted">{{ t('common.empty') }}</div>
    <div v-else class="table-wrap">
      <table class="squad-table">
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              :aria-sort="
                sortColumn === column.key
                  ? sortDirection === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none'
              "
              :class="{ numeric: column.numeric, sorted: sortColumn === column.key }"
            >
              <button type="button" @click="sortBy(column.key)">
                {{ column.label }}
                <span v-if="sortColumn === column.key" aria-hidden="true">{{
                  sortDirection === 'asc' ? '↑' : '↓'
                }}</span>
                <span v-else class="sort-hint" aria-hidden="true">↕</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="player in sortedPlayers"
            :key="player.id"
            tabindex="0"
            @click="openPlayer(player.id)"
            @keydown.enter="openPlayer(player.id)"
          >
            <td
              v-for="column in columns"
              :key="column.key"
              :class="[{ numeric: column.numeric }, column.key === 'name' ? 'name-cell' : '']"
            >
              <template v-if="column.key === 'name'">
                <PlayerPhoto :player-id="player.id" :name="player.name" :size="30" />
                <span class="name-copy">
                  <span class="player-name">{{ player.name }}</span>
                  <span
                    v-for="status in availabilityLabels(player)"
                    :key="status"
                    class="availability"
                  >
                    {{ status }}
                  </span>
                </span>
              </template>
              <template v-else-if="column.key === 'position'">
                <span class="position-badge" :class="positionClass(primaryPosition(player))">
                  {{ column.value(player) }}
                </span>
              </template>
              <template v-else>{{ column.value(player) }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTrainingStore } from '@/stores/useTrainingStore'
import type { Player, PlayerAttributes } from '@eleven/shared-types'
import playersRepo from '@/db/repositories/playersRepo'
import PageShell from '@/components/base/PageShell.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import {
  calculatePlayerOverall,
  comparePlayerPosition,
  positionSortRank,
  primaryPosition,
} from '@/utils/playerPositions'

type ViewId = 'attributes' | 'statistics' | 'contract' | 'training'
type SquadColumn = {
  key: string
  label: string
  numeric?: boolean
  value: (player: Player) => string | number
  sortValue?: (player: Player) => string | number
}

const ATTRIBUTE_LABELS: Record<keyof PlayerAttributes, string> = {
  finishing: 'Finalização',
  passing: 'Passe',
  defending: 'Marcação',
  speed: 'Velocidade',
  physical: 'Físico',
  technique: 'Técnica',
  reflexes: 'Reflexos',
}
const TRAINING_LABELS: Record<string, string> = {
  physical: 'Físico',
  technical: 'Técnico',
  tactical: 'Tático',
  rest: 'Descanso',
}
const TRAINING_ATTRIBUTES: Record<string, Array<keyof PlayerAttributes>> = {
  physical: ['physical', 'speed'],
  technical: ['technique', 'passing', 'finishing'],
  tactical: ['defending', 'passing'],
  rest: [],
}

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const trainingStore = useTrainingStore()
const players = ref<Player[]>([])
const loading = ref(true)
const loadError = ref('')
const currentView = ref<ViewId>('attributes')
const sortColumn = ref('overall')
const sortDirection = ref<'asc' | 'desc'>('desc')
const views: Array<{ id: ViewId; label: string }> = [
  { id: 'attributes', label: 'Atributos' },
  { id: 'statistics', label: 'Estatísticas' },
  { id: 'contract', label: 'Contrato' },
  { id: 'training', label: 'Treino' },
]

function overall(player: Player): number {
  return calculatePlayerOverall(player)
}

function position(player: Player): string {
  return primaryPosition(player) ?? '—'
}

function positionClass(positionCode?: string): string {
  if (positionCode === 'GK') return 'position-goalkeeper'
  if (positionCode && ['LW', 'RW', 'CF', 'ST'].includes(positionCode)) return 'position-attack'
  if (positionCode && ['LB', 'RB', 'LWB', 'RWB', 'CB'].includes(positionCode))
    return 'position-defense'
  if (positionCode && ['CDM', 'CM', 'LM', 'RM', 'CAM'].includes(positionCode))
    return 'position-midfield'
  return ''
}

function availabilityLabels(player: Player): string[] {
  const labels: string[] = []
  if (player.injuryMatchesRemaining) {
    labels.push(t('squad.injuredForMatches', { count: player.injuryMatchesRemaining }))
  }
  if (player.suspensionMatchesRemaining) {
    labels.push(t('squad.suspendedForMatches', { count: player.suspensionMatchesRemaining }))
  }
  return labels
}

function historyStats(player: Player) {
  const history = player.history ?? []
  const appearances = history.reduce((total, entry) => total + entry.appearances, 0)
  const ratingTotal = history.reduce(
    (total, entry) => total + entry.averageRating * entry.appearances,
    0,
  )
  return {
    appearances,
    goals: history.reduce((total, entry) => total + entry.goals, 0),
    assists: history.reduce((total, entry) => total + entry.assists, 0),
    rating: appearances > 0 ? ratingTotal / appearances : 0,
  }
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR').format(date)
}

const columns = computed<SquadColumn[]>(() => {
  const name: SquadColumn = {
    key: 'name',
    label: t('squad.columns.name'),
    value: (player) => player.name,
  }
  const pos: SquadColumn = {
    key: 'position',
    label: t('squad.columns.position'),
    value: position,
    sortValue: positionSortRank,
  }
  const age: SquadColumn = {
    key: 'age',
    label: t('squad.columns.age'),
    numeric: true,
    value: (player) => player.age,
  }
  const rating: SquadColumn = {
    key: 'overall',
    label: 'OVR',
    numeric: true,
    value: overall,
  }

  if (currentView.value === 'attributes') {
    return [
      name,
      pos,
      rating,
      ...Object.entries(ATTRIBUTE_LABELS).map(([key, label]) => ({
        key,
        label,
        numeric: true,
        value: (player: Player) => player.attributes[key as keyof PlayerAttributes],
      })),
    ]
  }

  if (currentView.value === 'statistics') {
    return [
      name,
      age,
      ...[
        { key: 'appearances', label: 'Jogos' },
        { key: 'goals', label: 'Gols' },
        { key: 'assists', label: 'Assist.' },
      ].map(({ key, label }) => ({
        key,
        label,
        numeric: true,
        value: (player: Player) => historyStats(player)[key as 'appearances' | 'goals' | 'assists'],
      })),
      {
        key: 'averageRating',
        label: 'Nota média',
        numeric: true,
        value: (player: Player) => historyStats(player).rating.toFixed(2),
        sortValue: (player: Player) => historyStats(player).rating,
      },
    ]
  }

  if (currentView.value === 'contract') {
    return [
      name,
      pos,
      age,
      {
        key: 'contractUntil',
        label: 'Fim do contrato',
        value: (player) => formatDate(player.contractUntil),
        sortValue: (player) => player.contractUntil,
      },
      {
        key: 'salary',
        label: 'Salário / sem.',
        numeric: true,
        value: (player) => formatCurrency(player.salary),
        sortValue: (player) => player.salary,
      },
      {
        key: 'value',
        label: 'Valor de mercado',
        numeric: true,
        value: (player) => formatCurrency(player.value),
      },
    ]
  }

  return [
    name,
    pos,
    rating,
    {
      key: 'fitness',
      label: 'Condição',
      numeric: true,
      value: (player) => `${player.fitness}%`,
      sortValue: (player) => player.fitness,
    },
    {
      key: 'morale',
      label: 'Moral',
      numeric: true,
      value: (player) => `${player.morale}%`,
      sortValue: (player) => player.morale,
    },
    { key: 'training', label: 'Foco atual', value: () => trainingFocusLabel() },
    {
      key: 'trainingAttributes',
      label: 'Atributos treinados',
      value: (player) => trainingAttributeSummary(player),
      sortValue: (player) => trainingAttributeScore(player),
    },
  ]
})

const sortedPlayers = computed(() => {
  const column = columns.value.find((candidate) => candidate.key === sortColumn.value)
  if (!column) return players.value
  const direction = sortDirection.value === 'asc' ? 1 : -1
  return [...players.value].sort((a, b) => {
    const aValue = column.sortValue?.(a) ?? column.value(a)
    const bValue = column.sortValue?.(b) ?? column.value(b)
    if (column.key === 'position') return comparePlayerPosition(a, b) * direction
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return (aValue - bValue) * direction
    }
    return String(aValue).localeCompare(String(bValue), 'pt-BR', { numeric: true }) * direction
  })
})

function sortBy(key: string): void {
  if (key === 'position') {
    sortColumn.value = key
    sortDirection.value = 'asc'
    return
  }
  if (sortColumn.value === key) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortColumn.value = key
    sortDirection.value = key === 'name' ? 'asc' : 'desc'
  }
}

function changeView(view: ViewId): void {
  currentView.value = view
  sortColumn.value =
    view === 'statistics' ? 'appearances' : view === 'contract' ? 'contractUntil' : 'overall'
  sortDirection.value = 'desc'
}

function trainingFocusLabel(): string {
  const focus = trainingStore.currentPlan?.focus ?? ''
  return TRAINING_LABELS[focus] ?? '—'
}

function trainingAttributeSummary(player: Player): string {
  const focus = trainingStore.currentPlan?.focus ?? ''
  const trained = TRAINING_ATTRIBUTES[focus] ?? []
  if (focus === 'rest') return `Condição ${player.fitness}%`
  if (trained.length === 0) return '—'
  return trained.map((key) => `${ATTRIBUTE_LABELS[key]} ${player.attributes[key]}`).join(' · ')
}

function trainingAttributeScore(player: Player): number {
  const focus = trainingStore.currentPlan?.focus ?? ''
  const trained = TRAINING_ATTRIBUTES[focus] ?? []
  if (focus === 'rest') return player.fitness
  if (trained.length === 0) return 0
  return trained.reduce((total, key) => total + player.attributes[key], 0) / trained.length
}

function openPlayer(id: string): void {
  router.push({ name: 'player', params: { id } })
}

onMounted(async () => {
  try {
    const clubId = saveStore.currentSave?.playerClubId
    if (!clubId) throw new Error('Selecione um clube para visualizar o elenco.')
    const [clubPlayers] = await Promise.all([
      playersRepo.getByClubId(clubId),
      trainingStore.loadCurrentPlan(),
    ])
    players.value = clubPlayers
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.squad-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--spacing-md);
}
.page-title {
  margin: 0;
  color: var(--color-text);
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 600;
}
.subtitle,
.muted {
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.error {
  color: var(--color-danger);
  font-size: 13px;
}
.view-switcher {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.view-switcher button {
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.view-switcher button.active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 700;
}
.table-wrap {
  width: 100%;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}
.squad-table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
}
.squad-table th,
.squad-table td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: 12px;
}
.squad-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  text-align: left;
}
.squad-table th button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.squad-table th.sorted,
.squad-table th.sorted button {
  color: var(--color-primary);
}
.sort-hint {
  opacity: 0.4;
}
.squad-table .numeric {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.squad-table tbody tr {
  cursor: pointer;
}
.squad-table tbody tr:hover,
.squad-table tbody tr:focus-visible {
  outline: none;
  background: var(--color-surface-muted);
}
.squad-table tbody tr:last-child td {
  border-bottom: 0;
}
.squad-table td.name-cell {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 190px;
}
.player-name {
  font-weight: 600;
}
.name-copy {
  display: grid;
  gap: 2px;
}
.availability {
  color: var(--color-danger);
  font-size: 10px;
}
.position-badge {
  display: inline-block;
  padding: 1px 5px;
  border: 1px solid currentColor;
  border-radius: var(--radius-pill);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.5;
}
.position-attack {
  color: var(--color-position-attack);
}
.position-midfield {
  color: var(--color-position-midfield);
}
.position-defense {
  color: var(--color-position-defense);
}
.position-goalkeeper {
  color: var(--color-position-goalkeeper);
}
@media (max-width: 800px) {
  .squad-header {
    align-items: flex-start;
    flex-direction: column;
    gap: var(--spacing-sm);
  }
}
</style>
