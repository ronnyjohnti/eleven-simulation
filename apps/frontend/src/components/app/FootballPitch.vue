<template>
  <div
    class="pitch"
    :class="[{ live, vertical: orientation === 'vertical', interactive }]"
    @dragover.prevent="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <svg
      :viewBox="`0 0 ${width} ${height}`"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      :aria-label="t('pitch.label')"
    >
      <rect x="0" y="0" :width="width" :height="height" class="grass" />
      <g class="lines">
        <template v-if="orientation === 'vertical'">
          <rect
            :x="margin"
            :y="margin"
            :width="width - margin * 2"
            :height="height - margin * 2"
            fill="none"
          />
          <line :x1="margin" :y1="height / 2" :x2="width - margin" :y2="height / 2" />
          <circle :cx="width / 2" :cy="height / 2" r="48" fill="none" />
          <circle :cx="width / 2" :cy="height / 2" r="3" />
          <rect :x="width / 2 - 112" :y="margin" width="224" height="82" fill="none" />
          <rect :x="width / 2 - 64" :y="margin" width="128" height="32" fill="none" />
          <circle :cx="width / 2" :cy="margin + 56" r="3" />
          <rect
            :x="width / 2 - 112"
            :y="height - margin - 82"
            width="224"
            height="82"
            fill="none"
          />
          <rect :x="width / 2 - 64" :y="height - margin - 32" width="128" height="32" fill="none" />
          <circle :cx="width / 2" :cy="height - margin - 56" r="3" />
          <rect :x="width / 2 - 44" :y="2" width="88" height="12" class="goal" />
          <rect :x="width / 2 - 44" :y="height - 14" width="88" height="12" class="goal" />
        </template>
        <template v-else>
          <rect
            :x="margin"
            :y="margin"
            :width="width - margin * 2"
            :height="height - margin * 2"
            fill="none"
          />
          <line :x1="width / 2" :y1="margin" :x2="width / 2" :y2="height - margin" />
          <circle :cx="width / 2" :cy="height / 2" r="70" fill="none" />
          <circle :cx="width / 2" :cy="height / 2" r="3" />
          <rect :x="margin" :y="height / 2 - 112" width="82" height="224" fill="none" />
          <rect :x="margin" :y="height / 2 - 64" width="32" height="128" fill="none" />
          <circle :cx="margin + 56" :cy="height / 2" r="3" />
          <rect
            :x="width - margin - 82"
            :y="height / 2 - 112"
            width="82"
            height="224"
            fill="none"
          />
          <rect :x="width - margin - 32" :y="height / 2 - 64" width="32" height="128" fill="none" />
          <circle :cx="width - margin - 56" :cy="height / 2" r="3" />
          <rect :x="2" :y="height / 2 - 45" width="12" height="90" class="goal" />
          <rect :x="width - 14" :y="height / 2 - 45" width="12" height="90" class="goal" />
        </template>
      </g>
    </svg>
    <button
      v-for="zone in zones"
      :key="zone.slot"
      type="button"
      class="quadrant"
      :class="[
        positionClass(zone.position),
        {
          goalkeeper: zone.isGoalkeeper,
          occupied: zone.playerName,
          selected: zone.selected,
          'drop-target': hoveredSlot === zone.slot,
        },
      ]"
      :style="{ left: `${zone.x}%`, top: `${zone.y}%` }"
      :aria-label="zoneLabel(zone)"
      @click.stop="handleZoneClick(zone)"
      @contextmenu.prevent.stop="openZonePositionMenu($event, zone.slot)"
    >
      <span class="zone-position">{{ zone.position }}</span>
      <span v-if="zone.playerRating !== undefined" class="zone-rating">{{
        Math.round(zone.playerRating)
      }}</span>
    </button>
    <button
      v-for="player in players"
      :key="player.id ?? `${player.label}-${player.x}-${player.y}`"
      type="button"
      class="token"
      :class="[
        positionClass(player.position),
        {
          gk: player.isGK,
          selected: player.id && player.id === selectedPlayerId,
          empty: !player.id,
        },
      ]"
      :style="{ left: `${player.x}%`, top: `${player.y}%` }"
      :aria-label="player.id ? player.label : t('pitch.positionFree', { position: player.position ?? '' })"
      :draggable="interactive && Boolean(player.id)"
      @dragstart="handlePlayerDragStart($event, player)"
      @click.stop="player.id && emit('select-player', player.id)"
      @mouseenter="player.id && emit('hover-player', { playerId: player.id, x: $event.clientX, y: $event.clientY })"
      @mouseleave="emit('leave-player')"
      @contextmenu.prevent.stop="player.id && openPlayerMenu($event, player.id)"
    >
      <PlayerPhoto
        v-if="player.id"
        class="avatar"
        :player-id="player.id"
        :name="player.label"
        :size="30"
      />
      <span v-else class="init">{{ player.inicial || '+' }}</span>
      <span class="plabel">{{ player.label }}</span>
      <span v-if="player.condition !== undefined" class="pstatus">
        <span v-if="player.isArriving" class="arriving">↑</span>
        <RatingBadge
          v-else-if="player.rating"
          class="!px-1 !py-0 !text-[10px]"
          :rating="player.rating"
        />
        <span class="condition" :class="conditionLevel(player.condition)">
          {{ Math.round(player.condition) }}%
        </span>
        <span v-if="player.isBooked" class="booked" :title="t('match.cards.yellow')" />
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PositionCode } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'
import { conditionLevel } from '@/utils/condition'

export interface PitchPlayer {
  id?: string
  slot?: number
  x: number
  y: number
  inicial: string
  label: string
  position?: PositionCode
  positionOptions?: PositionCode[]
  isGK?: boolean
  /** How the player is in the match being played; absent when preparing one. */
  condition?: number
  rating?: number | null
  isBooked?: boolean
  /** About to come on. */
  isArriving?: boolean
}

export interface PitchZone {
  slot: number
  x: number
  y: number
  position: PositionCode
  isGoalkeeper?: boolean
  playerId?: string
  playerName?: string
  playerRating?: number
  selected?: boolean
}

const { t } = useI18n()

function zoneLabel(zone: PitchZone): string {
  const params = { zone: zone.slot + 1, position: zone.position }
  return zone.playerName
    ? t('pitch.zoneTaken', { ...params, player: zone.playerName })
    : t('pitch.zoneFree', params)
}

const props = withDefaults(
  defineProps<{
    players?: PitchPlayer[]
    zones?: PitchZone[]
    live?: boolean
    orientation?: 'horizontal' | 'vertical'
    interactive?: boolean
    selectedPlayerId?: string
  }>(),
  {
    players: () => [],
    zones: () => [],
    live: false,
    orientation: 'horizontal',
    interactive: false,
    selectedPlayerId: '',
  },
)

const emit = defineEmits<{
  'drop-player': [payload: { playerId: string; slot: number }]
  'select-player': [playerId: string]
  'select-zone': [slot: number]
  'hover-player': [payload: { playerId: string; x: number; y: number }]
  'leave-player': []
  'open-position-menu': [payload: { slot: number; x: number; y: number }]
  'open-player-menu': [payload: { playerId: string; x: number; y: number }]
}>()

function handleZoneClick(zone: PitchZone): void {
  emit('select-zone', zone.slot)
  if (zone.playerId) {
    emit('select-player', zone.playerId)
  }
}

const width = props.orientation === 'vertical' ? 420 : 920
const height = props.orientation === 'vertical' ? 640 : 420
const margin = 14
const hoveredSlot = ref<number | null>(null)

function handlePlayerDragStart(event: DragEvent, player: PitchPlayer): void {
  if (!player.id || !event.dataTransfer) return
  event.dataTransfer.setData('text/plain', player.id)
  event.dataTransfer.effectAllowed = 'move'
}

function handleDrop(event: DragEvent): void {
  if (!props.interactive || !event.dataTransfer || props.zones.length === 0) {
    hoveredSlot.value = null
    return
  }
  const playerId = event.dataTransfer.getData('text/plain')
  const bounds =
    event.currentTarget instanceof HTMLElement ? event.currentTarget.getBoundingClientRect() : null
  if (!playerId || !bounds || bounds.width === 0 || bounds.height === 0) return

  const x = ((event.clientX - bounds.left) / bounds.width) * 100
  const y = ((event.clientY - bounds.top) / bounds.height) * 100
  const target = props.zones.reduce(
    (nearest, zone) => {
      const distance = (zone.x - x) ** 2 + (zone.y - y) ** 2
      return distance < nearest.distance ? { slot: zone.slot, distance } : nearest
    },
    { slot: props.zones[0]?.slot ?? 0, distance: Number.POSITIVE_INFINITY },
  )
  hoveredSlot.value = null
  emit('drop-player', { playerId, slot: target.slot })
}

function handleDragOver(event: DragEvent): void {
  if (!props.interactive || props.zones.length === 0) return
  const bounds =
    event.currentTarget instanceof HTMLElement ? event.currentTarget.getBoundingClientRect() : null
  if (!bounds || bounds.width === 0 || bounds.height === 0) return

  const x = ((event.clientX - bounds.left) / bounds.width) * 100
  const y = ((event.clientY - bounds.top) / bounds.height) * 100
  hoveredSlot.value = props.zones.reduce(
    (nearest, zone) => {
      const distance = (zone.x - x) ** 2 + (zone.y - y) ** 2
      return distance < nearest.distance ? { slot: zone.slot, distance } : nearest
    },
    { slot: props.zones[0]?.slot ?? 0, distance: Number.POSITIVE_INFINITY },
  ).slot
}

function handleDragLeave(event: DragEvent): void {
  if (
    event.currentTarget instanceof HTMLElement &&
    !event.currentTarget.contains(event.relatedTarget as Node | null)
  ) {
    hoveredSlot.value = null
  }
}

function openZonePositionMenu(event: MouseEvent, slot: number): void {
  if (!props.interactive) return
  emit('open-position-menu', { slot, x: event.clientX, y: event.clientY })
}

function openPlayerMenu(event: MouseEvent, playerId: string): void {
  if (!props.interactive) return
  emit('open-player-menu', { playerId, x: event.clientX, y: event.clientY })
}

function positionClass(position?: PositionCode): string {
  if (position === 'GK') return 'position-goalkeeper'
  if (position && ['LW', 'RW', 'CF', 'ST'].includes(position)) return 'position-attack'
  if (position && ['LB', 'RB', 'LWB', 'RWB', 'CB'].includes(position)) return 'position-defense'
  if (position && ['CDM', 'CM', 'LM', 'RM', 'CAM'].includes(position)) return 'position-midfield'
  return ''
}
</script>

<style scoped>
.pitch {
  position: relative;
  width: 100%;
  aspect-ratio: 920 / 420;
  background: var(--pitch-green, #1e9e4b);
  border: 1px solid rgba(255, 255, 255, 0.38);
  border-radius: var(--radius-card);
  overflow: hidden;
  touch-action: none;
}
.pitch.vertical {
  width: auto;
  height: 100%;
  max-width: 100%;
  max-height: calc(100dvh - 240px);
  aspect-ratio: 420 / 640;
}
.pitch.live {
  box-shadow: var(--shadow-card);
}
.pitch.interactive {
  border-color: rgba(255, 255, 255, 0.65);
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.lines rect,
.lines circle,
.lines path {
  stroke: rgba(255, 255, 255, 0.8);
  stroke-width: 2;
}
.lines line {
  stroke: rgba(255, 255, 255, 0.8);
  stroke-width: 2;
}
.lines circle:not([fill]) {
  fill: rgba(255, 255, 255, 0.8);
  stroke: none;
}
.goal {
  fill: rgba(255, 255, 255, 0.93);
}
.grass {
  fill: transparent;
}
.token {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  background: none;
  border: none;
  cursor: default;
  padding: 0;
}
.interactive .token {
  cursor: grab;
}
.interactive .token:active {
  cursor: grabbing;
}
.quadrant {
  position: absolute;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-direction: row;
  width: 18%;
  height: 15%;
  padding: 4px;
  transform: translate(-50%, -50%);
  border: 1px dashed color-mix(in srgb, var(--position-color, #fff) 80%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--position-color, #fff) 9%, transparent);
  color: #fff;
  font-family: var(--font-mono);
  cursor: context-menu;
}
.quadrant.goalkeeper {
  width: 28%;
  height: 10%;
}
.quadrant.occupied {
  border-style: solid;
  background: color-mix(in srgb, var(--position-color, #fff) 20%, rgba(8, 55, 27, 0.7));
}
.quadrant.selected {
  outline: 2px solid #facc15;
  outline-offset: 1px;
  background: color-mix(in srgb, var(--position-color, #fff) 28%, rgba(8, 55, 27, 0.7));
}
.quadrant.drop-target {
  border: 2px solid #fff;
  outline: 3px solid #facc15;
  outline-offset: 2px;
  background: color-mix(in srgb, var(--position-color, #fff) 40%, rgba(8, 55, 27, 0.7));
  transform: translate(-50%, -50%) scale(1.06);
}
.zone-position {
  color: var(--position-color, #fff);
  font-size: 10px;
  font-weight: 700;
}
.zone-rating {
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
}
.interactive .token {
  z-index: 2;
}
.init {
  width: clamp(26px, 3vw, 36px);
  height: clamp(26px, 3vw, 36px);
  border-radius: 9999px;
  display: grid;
  place-items: center;
  background: color-mix(
    in srgb,
    var(--position-color, var(--color-surface)) 28%,
    var(--color-surface)
  );
  color: var(--color-text);
  border: 2px solid var(--position-color, #09090b);
  font-family: var(--font-display);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.avatar {
  border: 2px solid var(--position-color, #09090b) !important;
}
.selected .avatar {
  outline: 3px solid #facc15;
  outline-offset: 1px;
}
.gk .init {
  background: color-mix(in srgb, var(--color-position-goalkeeper) 30%, var(--color-surface));
}
.selected .init {
  outline: 3px solid #facc15;
  outline-offset: 1px;
}
.empty .init {
  background: rgba(9, 9, 11, 0.35);
  color: #fff;
  border: 1px dashed rgba(255, 255, 255, 0.8);
}
.empty .plabel {
  font-weight: 700;
}
.plabel {
  max-width: 56px;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 8px;
  color: rgba(255, 255, 255, 0.98);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
  white-space: nowrap;
}
.pstatus {
  display: flex;
  align-items: center;
  gap: 3px;
}
.condition,
.arriving {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--color-surface-container-lowest);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  line-height: 15px;
}
.condition.secure,
.arriving {
  color: var(--color-primary);
}
.condition.warning {
  color: var(--color-tertiary-container);
}
.condition.critical {
  color: var(--color-error);
}
.booked {
  width: 7px;
  height: 10px;
  border-radius: 1px;
  background: var(--color-tertiary-container);
}
@media (max-width: 700px) {
  .quadrant {
    padding: 2px;
  }
  .zone-position {
    font-size: 9px;
  }
  .zone-rating {
    font-size: 8px;
  }
}

.position-attack {
  --position-color: var(--color-position-attack);
}
.position-midfield {
  --position-color: var(--color-position-midfield);
}
.position-defense {
  --position-color: var(--color-position-defense);
}
.position-goalkeeper {
  --position-color: var(--color-position-goalkeeper);
}

@media (prefers-reduced-motion: reduce) {
  .pitch,
  .token {
    transition: none;
  }
}
</style>
