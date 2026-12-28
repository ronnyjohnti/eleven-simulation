<template>
  <div class="space-y-6" @click="handleBackgroundClick">
    <!-- Top Context Command Bar -->
    <TacticsCommandBar
      :formation="currentFormation"
      :formations="formations"
      :style-value="tacticsStore.currentSetup?.style ?? 'balanced'"
      :lineup-count="lineupBySlot.size"
      :avg-overall="avgLineupOverall"
      :avg-fitness="avgLineupFitness"
      :loading="loading"
      :foreigners="foreigners"
      :status-message="statusMessage"
      @select-formation="setFormation"
      @select-style="(style) => tacticsStore.setStyle(style)"
      @auto-pick="autoPickSquad"
      @clear="clearLineup"
      @save="handleSave"
    />

    <div
      v-if="loadError"
      role="alert"
      class="p-4 rounded-xl bg-error/15 border border-error/30 text-error text-sm font-medium"
    >
      {{ loadError }}
    </div>

    <!-- Main Workspace: 2D Pitch (Left) + Sortable Player List (Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Interactive 2D FootballPitch -->
      <div
        class="xl:col-span-6 space-y-6 w-full h-[640px] max-h-[calc(100dvh-200px)] flex justify-center"
      >
        <FootballPitch
          class="board"
          orientation="vertical"
          interactive
          :players="pitchPlayers"
          :zones="pitchZones"
          :selected-player-id="selectedPlayerId"
          :width="600"
          :height="1080"
          @drop-player="handlePlayerDrop"
          @select-player="selectPlayer"
          @select-zone="handleZoneClick"
          @hover-player="handleHoverPlayer"
          @leave-player="handleLeavePlayer"
          @open-position-menu="openPositionMenu"
          @open-player-menu="openPlayerMenu"
        />
      </div>

      <!-- Right (6 cols): Sortable Player List + Tactical Instructions -->
      <div class="xl:col-span-6 space-y-6">
        <TacticsBenchDeck
          :players="sortedRoster"
          :selected-player-id="selectedPlayerId"
          :lineup-position-map="lineupPositionMap"
          :sort-key="rosterSortKey"
          :sort-direction="rosterSortDirection"
          @select-player="selectPlayer"
          @sort="sortRoster"
          @hover-player="handleHoverPlayer"
          @leave-player="handleLeavePlayer"
          @inspect-player="handleInspectPlayer"
        />

        <TacticsInstructionsDeck
          :instructions="tacticsStore.currentSetup?.instructions ?? []"
          @toggle-instruction="(inst, enabled) => tacticsStore.setInstruction(inst, enabled)"
        />
      </div>
    </div>

    <!-- Floating Player Inspector (hover or list info button) -->
    <TacticsPlayerInspector
      v-if="inspectedPlayerState"
      :player="inspectedPlayer"
      :overall="inspectedPlayer ? overallRating(inspectedPlayer) : 0"
      :original-position="inspectedOriginalPosition"
      :assigned-position="inspectedAssignedPosition as PositionCode"
      :affinity="inspectedPositionAffinity"
      :attributes="inspectedAttributes"
      :x="inspectedPlayerState.x"
      :y="inspectedPlayerState.y"
      :pinned="inspectedPlayerState.pinned"
      @close="inspectedPlayerState = null"
    />

    <!-- Context Menus -->
    <TacticsContextMenus
      :menu="positionMenu"
      :position-options="positionMenuOptions"
      :player-positions="playerMenuPositions"
      :slot-position="slotPosition"
      :is-goalkeeper="isGoalkeeperById"
      @choose-position="chooseSlotPosition"
      @remove-player="removePlayerFromLineup"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import type { PositionCode } from '@eleven/shared-types'
import FootballPitch from '@/components/app/FootballPitch.vue'
import TacticsCommandBar from '@/components/tactics/TacticsCommandBar.vue'
import TacticsBenchDeck from '@/components/tactics/TacticsBenchDeck.vue'
import TacticsInstructionsDeck from '@/components/tactics/TacticsInstructionsDeck.vue'
import TacticsPlayerInspector from '@/components/tactics/TacticsPlayerInspector.vue'
import TacticsContextMenus from '@/components/tactics/TacticsContextMenus.vue'
import { useTacticsLineup } from '@/composables/useTacticsLineup'

const {
  tacticsStore,
  formations,
  selectedPlayerId,
  loading,
  statusMessage,
  loadError,
  positionMenu,
  rosterSortKey,
  rosterSortDirection,
  inspectedPlayerState,
  currentFormation,
  lineupBySlot,
  positionMenuOptions,
  playerMenuPositions,
  pitchPlayers,
  pitchZones,
  sortedRoster,
  lineupPositionMap,
  avgLineupOverall,
  avgLineupFitness,
  foreigners,
  inspectedPlayer,
  inspectedOriginalPosition,
  inspectedAssignedPosition,
  inspectedPositionAffinity,
  inspectedAttributes,
  load,
  overallRating,
  slotPosition,
  isGoalkeeperById,
  autoPickSquad,
  setFormation,
  sortRoster,
  openPositionMenu,
  openPlayerMenu,
  chooseSlotPosition,
  clearLineup,
  selectPlayer,
  removePlayerFromLineup,
  handlePlayerDrop,
  handleZoneClick,
  handleHoverPlayer,
  handleLeavePlayer,
  handleInspectPlayer,
  handleBackgroundClick,
  handleSave,
} = useTacticsLineup()

onMounted(load)
</script>

<style scoped>
.board {
  justify-self: center;
  --pitch-green: #0b1712;
  border-color: color-mix(in srgb, var(--color-primary) 28%, transparent) !important;
}
</style>
