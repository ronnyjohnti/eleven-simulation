<template>
  <div
    v-if="players.length > 0"
    class="tactics-view"
  >
    <div class="header">
      <h1>{{ t('tactics.title') }}</h1>
      <div class="actions">
        <button
          class="btn-primary"
          @click="handleSave"
        >
          {{ t('common.save') }}
        </button>
      </div>
    </div>

    <div class="main-layout">
      <!-- Left side: Board -->
      <div class="board-container">
        <div class="formation-selector">
          <label>{{ t('tactics.formation') }}</label>
          <select
            v-model="tacticsStore.currentSetup.formation"
            @change="handleFormationChange"
          >
            <option
              v-for="f in formations"
              :key="f"
              :value="f"
            >
              {{ f }}
            </option>
          </select>
        </div>

        <TacticalBoard
          :formation="tacticsStore.currentSetup.formation"
          :lineup="tacticsStore.currentSetup.lineup"
          :players="players"
          :selected-index="selectedLineupIndex"
          @update:lineup="tacticsStore.updateLineup"
          @select="selectedLineupIndex = $event"
        />

        <div class="style-selector">
          <label>{{ t('tactics.style') }}</label>
          <div class="style-options">
            <button
              v-for="s in styles"
              :key="s"
              :class="{ active: tacticsStore.currentSetup.style === s }"
              @click="tacticsStore.setStyle(s)"
            >
              {{ t(`tactics.styles.${s}`) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Right side: Instructions and Squad -->
      <div class="side-panel">
        <div class="instructions-panel">
          <h2>{{ t('tactics.instructions') }}</h2>
          <div class="instructions-grid">
            <div
              v-for="inst in instructions"
              :key="inst"
              class="instruction-item"
              :class="{ active: tacticsStore.currentSetup.instructions.includes(inst) }"
              :title="t(`tactics.instructionDesc.${inst}`)"
              @click="toggleInstruction(inst)"
            >
              {{ t(`tactics.instructionsList.${inst}`) }}
            </div>
          </div>
        </div>

        <div class="squad-panel">
          <h2>{{ t('tactics.lineup') }}</h2>
          <div class="players-list">
            <div
              v-for="player in players"
              :key="player.id"
              class="player-item"
              :class="{ 'in-lineup': isInLineup(player.id) }"
              @click="togglePlayerInLineup(player)"
            >
              <span class="pos">{{ player.positions[0].code }}</span>
              <span class="name">{{ player.name }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div
    v-else
    class="loading"
  >
    {{ t('common.loading') }}
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTacticsStore } from '@/stores/useTacticsStore'
import type { Player, Formation, TacticalStyle, TacticalInstruction, LineupEntry } from '@eleven/shared-types'
import TacticalBoard from '../components/TacticalBoard.vue'
import playersRepo from "@/db/repositories/playersRepo";

const { t } = useI18n()
const saveStore = useSaveStore()
const tacticsStore = useTacticsStore()

const players = ref<Player[]>([])
const selectedLineupIndex = ref<number>(-1)
const formations: Formation[] = ['4-4-2', '4-3-3', '3-5-2', '5-4-1']
const styles: TacticalStyle[] = ['offensive', 'balanced', 'defensive']
const instructions: TacticalInstruction[] = [
  'high_press', 'long_ball', 'possession',
  'counter_attack', 'high_defensive_line', 'low_defensive_line'
]

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    players.value = await playersRepo.getByClubId(clubId)
    await tacticsStore.loadTactics(clubId)
    
    // Initialize lineup if empty
    if (tacticsStore.currentSetup.lineup.length === 0) {
      initializeDefaultLineup()
    }
  }
})

function initializeDefaultLineup() {
  // Simple logic to fill 11 players
  const sorted = [...players.value].sort((a, b) => b.attributes.passing - a.attributes.passing)
  const lineup = sorted.slice(0, 11).map((p) => ({
    playerId: p.id,
    position: 'ST' // Will be adjusted by board
  }))
  // Force one GK
  const gk = players.value.find(p => p.positions.some(pos => pos.code === 'GK'))
  if (gk) {
    lineup[0] = { playerId: gk.id, position: 'GK' }
  }
  tacticsStore.updateLineup(lineup as LineupEntry[])
}

function handleFormationChange() {
  // In a real app, we might want to re-seat players
}

function toggleInstruction(inst: TacticalInstruction) {
  const active = !tacticsStore.currentSetup.instructions.includes(inst)
  tacticsStore.setInstruction(inst, active)
}

function isInLineup(playerId: string) {
  return tacticsStore.currentSetup.lineup.some(l => l.playerId === playerId)
}

function togglePlayerInLineup(player: Player) {
  const index = tacticsStore.currentSetup.lineup.findIndex(l => l.playerId === player.id)
  
  if (index !== -1) {
    // Already in lineup, select it
    selectedLineupIndex.value = index
  } else {
    // Not in lineup, if we have a selection, replace
    if (selectedLineupIndex.value !== -1) {
      const newLineup = [...tacticsStore.currentSetup.lineup]
      newLineup[selectedLineupIndex.value] = {
        ...newLineup[selectedLineupIndex.value],
        playerId: player.id,
      }
      tacticsStore.updateLineup(newLineup)
    }
  }
}

async function handleSave() {
  // Logic already persists in store actions, but we could add feedback
}
</script>

<style scoped>
.tactics-view {
  padding: 1.5rem;
  max-width: 1200px;
  margin: 0 auto;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.main-layout {
  display: grid;
  grid-template-columns: 1fr 400px;
  gap: 2rem;
}

.board-container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.formation-selector, .style-selector {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.style-options {
  display: flex;
  gap: 0.5rem;
}

.style-options button {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #ccc;
  background: white;
  cursor: pointer;
}

.style-options button.active {
  background: #1976d2;
  color: white;
  border-color: #1976d2;
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.instructions-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.instruction-item {
  padding: 0.75rem;
  background: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  text-align: center;
}

.instruction-item.active {
  background: #e3f2fd;
  border-color: #2196f3;
  color: #1976d2;
}

.players-list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #eee;
  padding: 0.5rem;
}

.player-item {
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem;
  background: white;
  border-radius: 4px;
  font-size: 0.85rem;
  cursor: pointer;
}

.player-item:hover {
  background: #f0f0f0;
}

.player-item.in-lineup {
  opacity: 0.5;
  background: #e8f5e9;
}

.player-item .pos {
  font-weight: bold;
  color: #666;
  width: 30px;
}

.btn-primary {
  padding: 0.5rem 1.5rem;
  background: #1976d2;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.loading {
  display: flex;
  justify-content: center;
  padding: 4rem;
}
</style>
