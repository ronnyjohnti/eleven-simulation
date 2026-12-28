<template>
  <div class="space-y-4">
    <div class="panel">
      <div class="panel-header flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <h2 class="font-bold">{{ t('patchEditor.players.title') }} ({{ players.length }})</h2>
          <input
            v-model="searchTerm"
            type="text"
            :placeholder="t('patchEditor.players.search')"
            class="search-input"
          />
        </div>
        <BaseButton variant="primary" radius="control" @click="addPlayer">
          + {{ t('patchEditor.players.add') }}
        </BaseButton>
      </div>

      <div class="panel-body p-0">
        <div class="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table class="w-full text-left text-sm border-collapse">
            <thead class="sticky top-0 bg-[var(--color-surface-muted)] z-10 border-b border-[var(--color-border)]">
              <tr class="text-[var(--color-text-secondary)]">
                <th class="p-2 w-10 text-center">{{ t('patchEditor.fields.photo') }}</th>
                <th class="p-2">ID</th>
                <th class="p-2">{{ t('patchEditor.players.name') }}</th>
                <th class="p-2">{{ t('patchEditor.players.nationality') }}</th>
                <th class="p-2">{{ t('patchEditor.players.birthDate') }}</th>
                <th class="p-2">{{ t('patchEditor.players.positions') }}</th>
                <th class="p-2">{{ t('patchEditor.players.club') }}</th>
                <th class="p-2">{{ t('patchEditor.players.loanedFrom') }}</th>
                <th class="p-2">{{ t('patchEditor.table.finishing') }}</th>
                <th class="p-2">{{ t('patchEditor.table.passing') }}</th>
                <th class="p-2">{{ t('patchEditor.table.defending') }}</th>
                <th class="p-2">{{ t('patchEditor.table.speed') }}</th>
                <th class="p-2">{{ t('patchEditor.players.salary') }}</th>
                <th class="p-2 text-right">{{ t('patchEditor.fields.action') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredPlayers.length === 0">
                <td colspan="14" class="p-4 text-center text-[var(--color-text-secondary)]">
                  {{ t('patchEditor.players.empty') }}
                </td>
              </tr>
              <tr
                v-for="p in filteredPlayers"
                :key="p.id"
                class="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]"
              >
                <td class="p-2 text-center">
                  <EditorImage type="face" :image-id="p.id" :name="p.name" />
                </td>
                <td class="p-2">
                  <input v-model="p.id" type="text" class="input-inline w-20 font-mono text-xs" />
                </td>
                <td class="p-2">
                  <input v-model="p.name" type="text" class="input-inline font-medium min-w-[120px]" />
                </td>
                <td class="p-2 min-w-[150px]">
                  <CountrySelector
                    v-model="p.nationality"
                    :label="t('patchEditor.players.nationality')"
                  />
                </td>
                <td class="p-2 min-w-[140px]">
                  <!-- Data de Nascimento em vez de Idade estática -->
                  <div class="flex items-center gap-1">
                    <input
                      :value="getBirthDate(p)"
                      type="date"
                      class="input-inline text-xs"
                      @change="updateBirthDate(p, $event)"
                    />
                    <span class="text-xs text-[var(--color-text-secondary)] font-mono whitespace-nowrap">
                      {{ t('patchEditor.table.ageShort', { age: calculateAge(getBirthDate(p)) }) }}
                    </span>
                  </div>
                </td>
                <td class="p-2 min-w-[140px]">
                  <!-- Múltiplas Posições com familiaridade -->
                  <div class="flex items-center gap-1">
                    <span
                      v-for="(pos, pidx) in p.positions"
                      :key="pos.code"
                      class="px-1.5 py-0.5 rounded text-[11px] font-bold bg-[var(--color-surface-muted)] cursor-pointer"
                      :title="t('patchEditor.fields.familiarity', { value: pos.familiarity })"
                      @click="removePosition(p, pidx)"
                    >
                      {{ pos.code }} ✕
                    </span>
                    <select class="select-inline w-16 text-xs" @change="addPosition(p, $event)">
                      <option value="">{{ t('patchEditor.fields.addPosition') }}</option>
                      <option v-for="pos in POSITIONS" :key="pos" :value="pos">
                        {{ pos }}
                      </option>
                    </select>
                  </div>
                </td>
                <td class="p-2 min-w-[170px]">
                  <!-- Clube Contratual ou Sem Clube (Livre) -->
                  <ClubSelector
                    :label="t('patchEditor.players.club')"
                    :model-value="p.clubId"
                    :placeholder="t('patchEditor.table.freeAgent')"
                    :empty-label="t('patchEditor.table.freeAgent')"
                    @update:model-value="p.clubId = $event || null"
                  />
                </td>
                <td class="p-2 min-w-[170px]">
                  <!-- Empréstimo: o clube que cedeu o jogador -->
                  <ClubSelector
                    :label="t('patchEditor.players.loanedFrom')"
                    :model-value="p.loan?.loanedFromClubId"
                    :placeholder="t('patchEditor.fields.notLoaned')"
                    :empty-label="t('patchEditor.fields.notLoaned')"
                    :except="p.clubId ? [p.clubId] : []"
                    :disabled="!p.clubId"
                    @update:model-value="updateLoan(p, $event)"
                  />
                </td>
                <td class="p-2">
                  <input v-model.number="p.attributes.finishing" type="number" min="1" max="20" class="input-inline w-12" />
                </td>
                <td class="p-2">
                  <input v-model.number="p.attributes.passing" type="number" min="1" max="20" class="input-inline w-12" />
                </td>
                <td class="p-2">
                  <input v-model.number="p.attributes.defending" type="number" min="1" max="20" class="input-inline w-12" />
                </td>
                <td class="p-2">
                  <input v-model.number="p.attributes.speed" type="number" min="1" max="20" class="input-inline w-12" />
                </td>
                <td class="p-2">
                  <input v-model.number="p.salary" type="number" class="input-inline w-20" />
                </td>
                <td class="p-2 text-right">
                  <BaseButton variant="ghost" radius="control" @click="removePlayer(p.id)">
                    ✕
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player, Club, PositionCode } from '@eleven/shared-types'
import BaseButton from '@/components/base/BaseButton.vue'
import CountrySelector from '@/components/app/CountrySelector.vue'
import { searchable } from '@/utils/careers'
import ClubSelector from './ClubSelector.vue'
import EditorImage from './EditorImage.vue'

const POSITIONS: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'CF',
  'ST',
]

const players = defineModel<Player[]>('players', { required: true })
const props = defineProps<{
  clubs: Club[]
}>()

const { t } = useI18n()
const searchTerm = ref('')

const filteredPlayers = computed(() => {
  const term = searchable(searchTerm.value.trim())
  if (!term) return players.value.slice(0, 100)
  return players.value
    .filter(({ name, id, positions }) =>
      searchable(`${name} ${id} ${positions.map(({ code }) => code).join(' ')}`).includes(term),
    )
    .slice(0, 100)
})

function getBirthDate(p: Player): string {
  if (p.birthDate) return p.birthDate.slice(0, 10)
  // Fallback baseado na idade se ainda não tiver data exata definida
  const year = 2026 - (p.age || 20)
  return `${year}-01-01`
}

function calculateAge(birthDateStr: string): number {
  if (!birthDateStr) return 20
  const birth = new Date(birthDateStr)
  const refDate = new Date('2026-01-04')
  let age = refDate.getFullYear() - birth.getFullYear()
  const m = refDate.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && refDate.getDate() < birth.getDate())) {
    age--
  }
  return Math.max(14, age)
}

function updateBirthDate(p: Player, event: Event) {
  const val = (event.target as HTMLInputElement).value
  p.birthDate = val
  p.age = calculateAge(val)
}

function addPosition(p: Player, event: Event) {
  const select = event.target as HTMLSelectElement
  const code = select.value as PositionCode
  if (!code) return
  if (!p.positions) p.positions = []
  if (!p.positions.some((pos) => pos.code === code)) {
    const familiarity = p.positions.length === 0 ? 100 : 80
    p.positions.push({ code, familiarity })
  }
  select.value = ''
}

function removePosition(p: Player, index: number) {
  if (p.positions.length > 1) {
    p.positions.splice(index, 1)
  }
}

function updateLoan(p: Player, fromClubId: string) {
  if (!fromClubId) {
    delete p.loan
  } else {
    p.loan = {
      loanedFromClubId: fromClubId,
      loanUntil: '2026-12-31T00:00:00.000Z',
      wageSharePercentage: 100,
    }
  }
}

function addPlayer() {
  const newId = `player_${Date.now()}`
  const player: Player = {
    id: newId,
    name: t('patchEditor.fields.newPlayer'),
    birthDate: '2004-06-15',
    age: 21,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [
      { code: 'ST', familiarity: 100 },
      { code: 'RW', familiarity: 80 },
    ],
    attributes: {
      finishing: 12,
      passing: 10,
      defending: 8,
      speed: 13,
      physical: 11,
      technique: 12,
      reflexes: 5,
    },
    hidden: {
      consistency: 10,
      bigGamePerformance: 10,
      potential: 130,
    },
    morale: 80,
    fitness: 100,
    contractUntil: '2028-12-31',
    salary: 50000,
    value: 1000000,
    clubId: props.clubs[0]?.id || null, // null = sem clube
    history: [],
  }
  players.value = [player, ...players.value]
}

function removePlayer(playerId: string) {
  players.value = players.value.filter((p) => p.id !== playerId)
}
</script>

<style scoped>
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.panel-header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
.search-input {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
  width: 200px;
}
.input-inline,
.select-inline {
  padding: 4px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
</style>
