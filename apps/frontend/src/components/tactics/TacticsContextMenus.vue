<template>
  <div>
    <div
      v-if="menu?.type === 'position'"
      class="position-menu"
      :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      role="menu"
      :aria-label="t('tacticsView.zonePosTitle')"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">{{ t('tacticsView.zonePosTitle') }}</span>
      <button
        v-for="position in positionOptions"
        :key="position"
        type="button"
        role="menuitem"
        :class="{ active: position === slotPosition(menu.slot) }"
        @click="emit('choose-position', menu.slot, position)"
      >
        {{ position }}
      </button>
    </div>

    <div
      v-if="menu?.type === 'player'"
      class="position-menu"
      :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      role="menu"
      :aria-label="t('tacticsView.playerMenuTitle')"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">{{ t('tacticsView.playerMenuTitle') }}</span>
      <template v-if="playerPositions.length > 0 && menu.slot !== undefined">
        <button
          v-for="position in playerPositions"
          :key="position"
          type="button"
          role="menuitem"
          :class="{ active: position === slotPosition(menu.slot) }"
          @click="emit('choose-position', menu.slot, position)"
        >
          {{ t('tacticsView.playAs', { pos: position }) }}
        </button>
      </template>
      <button
        type="button"
        role="menuitem"
        :disabled="isGoalkeeper(menu.playerId)"
        @click="emit('remove-player', menu.playerId)"
      >
        {{ isGoalkeeper(menu.playerId) ? t('tacticsView.gkRequiredMenu') : t('tacticsView.removeLineup') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PositionCode } from '@eleven/shared-types'

export type TacticsContextMenu =
  | { type: 'position'; slot: number; x: number; y: number }
  | { type: 'player'; playerId: string; slot?: number; x: number; y: number }

defineProps<{
  menu: TacticsContextMenu | null
  positionOptions: PositionCode[]
  playerPositions: PositionCode[]
  slotPosition: (slot: number) => PositionCode
  isGoalkeeper: (playerId: string) => boolean
}>()

const emit = defineEmits<{
  'choose-position': [slot: number, position: PositionCode]
  'remove-player': [playerId: string]
}>()

const { t } = useI18n()
</script>

<style scoped>
.position-menu {
  position: fixed;
  z-index: 50;
  display: grid;
  min-width: 130px;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--color-outline-variant, rgba(255, 255, 255, 0.15));
  border-radius: 12px;
  background: var(--color-surface-container-high, #252a37);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
}

.menu-title {
  padding: 2px 6px 4px;
  color: var(--color-on-surface-variant, #bacbb9);
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.position-menu button {
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-on-surface, #dee2f3);
  font-family: var(--font-mono, monospace);
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}

.position-menu button:hover,
.position-menu button.active {
  background: var(--color-primary, #75ff9e);
  color: var(--color-on-primary, #003918);
  font-weight: 700;
}

.position-menu button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
