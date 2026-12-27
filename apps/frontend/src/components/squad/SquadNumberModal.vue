<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div
      class="bg-surface-container-low border border-outline-variant/20 rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[85vh] overflow-hidden"
    >
      <!-- Header -->
      <div class="p-5 border-b border-outline-variant/15 flex items-center justify-between">
        <div class="flex flex-col">
          <h2 class="font-headline-md text-lg text-on-surface font-semibold flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[22px]">format_list_numbered</span>
            {{ t('squad.shirtNumbersModal.title') }}
          </h2>
          <p class="font-body-sm text-xs text-on-surface-variant mt-0.5">
            {{ t('squad.shirtNumbersModal.subtitle') }}
          </p>
        </div>
        <button
          type="button"
          class="w-8 h-8 rounded-full hover:bg-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          @click="$emit('close')"
        >
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <!-- Quick Actions Bar -->
      <div class="px-5 py-3 bg-surface-container flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/15">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            @click="autoAssignStarterNumbers"
          >
            <span class="material-symbols-outlined text-[16px]">auto_fix_high</span>
            <span>{{ t('squad.shirtNumbersModal.autoAssign') }}</span>
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface font-label-md text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            @click="clearAllNumbers"
          >
            <span class="material-symbols-outlined text-[16px]">clear_all</span>
            <span>{{ t('squad.shirtNumbersModal.clearAll') }}</span>
          </button>
        </div>

        <div class="text-xs font-label-xs text-on-surface-variant">
          {{ t('squad.shirtNumbersModal.assignedCount', { assigned: assignedCount, total: players.length }) }}
        </div>
      </div>

      <!-- Duplicate Warnings Banner -->
      <div
        v-if="duplicateNumbers.length > 0"
        class="px-5 py-2.5 bg-error-container/40 border-b border-error/20 flex items-center gap-2 text-error text-xs font-label-md"
      >
        <span class="material-symbols-outlined text-[18px]">warning</span>
        <span>
          {{ t('squad.shirtNumbersModal.duplicateWarning', { number: duplicateNumbers.join(', #') }) }}
        </span>
      </div>

      <!-- Player List -->
      <div class="p-5 overflow-y-auto flex flex-col gap-2 flex-1 divide-y divide-outline-variant/10">
        <div
          v-for="player in sortedPlayers"
          :key="player.id"
          class="pt-2 first:pt-0 flex items-center justify-between gap-3"
        >
          <!-- Player Info -->
          <div class="flex items-center gap-3 min-w-0">
            <div class="relative w-8 h-8 rounded-full overflow-hidden bg-surface-container-highest shrink-0 border border-outline-variant/20">
              <PlayerPhoto :player-id="player.id" :name="player.name" :size="32" />
            </div>

            <div class="flex flex-col min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-headline-sm text-xs text-on-surface font-semibold truncate">
                  {{ player.name }}
                </span>
                <CountryFlag :country="player.nationality" />
              </div>
              <div class="flex items-center gap-2 mt-0.5">
                <PositionBadge :position="primaryPosition(player)" size="xs" />
                <span class="text-[11px] font-data-mono text-outline">
                  OVR {{ overall(player) }}
                </span>
              </div>
            </div>
          </div>

          <!-- Shirt Number Input -->
          <div class="flex items-center gap-2 shrink-0">
            <input
              type="number"
              min="1"
              max="99"
              :value="numbersMap[player.id] ?? ''"
              class="w-16 h-8 text-center bg-surface-container-highest rounded-lg font-data-mono text-sm font-bold text-on-surface border focus:outline-none focus:ring-1"
              :class="
                isDuplicate(numbersMap[player.id])
                  ? 'border-error text-error focus:ring-error'
                  : 'border-outline-variant/20 focus:ring-primary'
              "
              :placeholder="t('squad.headers.noShirt')"
              @input="onNumberInput(player.id, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>
      </div>

      <!-- Footer Buttons -->
      <div class="p-5 border-t border-outline-variant/15 flex items-center justify-end gap-3 bg-surface-container-low">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors cursor-pointer"
          @click="$emit('close')"
        >
          {{ t('squad.shirtNumbersModal.cancel') }}
        </button>
        <button
          type="button"
          class="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-on-primary font-label-md text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="duplicateNumbers.length > 0 || isSaving"
          @click="saveNumbers"
        >
          {{ t('squad.shirtNumbersModal.save') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import { calculatePlayerOverall, comparePlayerPosition, primaryPosition } from '@/utils/playerPositions'
import playersRepo from '@/db/repositories/playersRepo'

const props = defineProps<{
  isOpen: boolean
  players: Player[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', updated: Player[]): void
}>()

const { t } = useI18n()
const numbersMap = ref<Record<string, number | null>>({})
const isSaving = ref(false)

watch(
  () => props.players,
  (newPlayers) => {
    const map: Record<string, number | null> = {}
    for (const p of newPlayers) {
      map[p.id] = p.shirtNumber ?? null
    }
    numbersMap.value = map
  },
  { immediate: true },
)

const sortedPlayers = computed(() => {
  return [...props.players].sort((a, b) => {
    const posDiff = comparePlayerPosition(a, b)
    if (posDiff !== 0) return posDiff
    return overall(b) - overall(a)
  })
})

const assignedCount = computed(() => {
  return Object.values(numbersMap.value).filter((n) => typeof n === 'number' && n > 0).length
})

const duplicateNumbers = computed(() => {
  const counts: Record<number, number> = {}
  for (const num of Object.values(numbersMap.value)) {
    if (typeof num === 'number' && num > 0) {
      counts[num] = (counts[num] ?? 0) + 1
    }
  }
  return Object.entries(counts)
    .filter(([_, count]) => count > 1)
    .map(([num]) => Number(num))
})

function isDuplicate(num: number | null | undefined): boolean {
  if (!num) return false
  return duplicateNumbers.value.includes(num)
}

function overall(player: Player): number {
  return calculatePlayerOverall(player)
}

function onNumberInput(playerId: string, valStr: string): void {
  const trimmed = valStr.trim()
  if (!trimmed) {
    numbersMap.value[playerId] = null
    return
  }
  const parsed = parseInt(trimmed, 10)
  if (isNaN(parsed) || parsed < 1) {
    numbersMap.value[playerId] = null
  } else {
    numbersMap.value[playerId] = Math.min(99, parsed)
  }
}

function autoAssignStarterNumbers(): void {
  const used = new Set<number>()
  const map: Record<string, number | null> = {}

  // 1 for top goalkeeper
  const firstGoalkeeper = sortedPlayers.value.find((p) => primaryPosition(p) === 'GK')
  if (firstGoalkeeper) {
    map[firstGoalkeeper.id] = 1
    used.add(1)
  }

  // Next standard squad numbers
  let nextNum = 2
  for (const p of sortedPlayers.value) {
    if (map[p.id]) continue
    while (used.has(nextNum) && nextNum <= 99) {
      nextNum++
    }
    if (nextNum <= 99) {
      map[p.id] = nextNum
      used.add(nextNum)
      nextNum++
    }
  }

  numbersMap.value = map
}

function clearAllNumbers(): void {
  const map: Record<string, number | null> = {}
  for (const p of props.players) {
    map[p.id] = null
  }
  numbersMap.value = map
}

async function saveNumbers(): Promise<void> {
  if (duplicateNumbers.value.length > 0) return
  isSaving.value = true
  try {
    const updatedPlayers = props.players.map((p) => {
      const updated: Player = { ...p }
      const shirt = numbersMap.value[p.id]
      if (shirt) updated.shirtNumber = shirt
      else delete updated.shirtNumber
      return updated
    })

    for (const p of updatedPlayers) {
      await playersRepo.update(p.id, { shirtNumber: p.shirtNumber })
    }

    emit('saved', updatedPlayers)
    emit('close')
  } finally {
    isSaving.value = false
  }
}
</script>
