<template>
  <div
    class="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-md z-50 flex justify-end"
    @click.self="emit('close')"
  >
    <div
      class="w-full max-w-4xl h-full bg-surface-container-low border-l border-outline-variant/20 shadow-2xl p-6 flex flex-col justify-between overflow-y-auto"
    >
      <!-- Header do Drawer -->
      <div class="flex flex-col gap-1 pb-4 border-b border-outline-variant/15">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div
              class="w-9 h-9 rounded-xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center text-primary"
            >
              <span class="material-symbols-outlined text-[22px]">swap_horizontal_circle</span>
            </div>
            <div class="flex flex-col">
              <span class="font-headline text-base font-bold text-on-surface">
                {{ t('match.tacticalSubs') }}
              </span>
              <span class="font-data text-xs text-on-surface-variant">
                {{ t('match.subDrawerSubtitle', { minute: currentMinute, remaining: remainingSubs }) }}
              </span>
            </div>
          </div>

          <button
            type="button"
            class="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface"
            @click="emit('close')"
          >
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <span class="font-body text-xs text-on-surface-variant mt-1">
          {{ t('match.subDrawerHint') }}
        </span>
      </div>

      <!-- Conteúdo do Drawer -->
      <div class="flex flex-col gap-4 py-4 flex-1">
        <!-- Controles Rápidos de Formação e Estilo -->
        <div
          class="rounded-xl bg-surface-container p-3 flex flex-wrap items-center justify-between gap-3 border border-outline-variant/10"
        >
          <div class="flex items-center gap-2">
            <span class="font-data text-[10px] text-outline font-bold uppercase">Formação:</span>
            <select
              :value="formation"
              class="bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs rounded-lg px-2 py-1 font-data"
              @change="emit('formation-change', $event)"
            >
              <option v-for="f in formations" :key="f" :value="f">{{ f }}</option>
            </select>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              v-for="preset in presets"
              :key="preset.id"
              type="button"
              class="px-2 py-0.5 rounded-lg text-[10px] font-data font-bold transition-colors"
              :class="
                tacticalStyle === preset.style && activePresetId === preset.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
              "
              @click="emit('apply-preset', preset)"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>

        <p
          v-if="error"
          class="p-2.5 rounded-lg bg-error/20 border border-error/30 text-error text-xs font-semibold"
          role="alert"
        >
          {{ error }}
        </p>

        <!-- GRID CENTRAL DO DRAWER -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div class="md:col-span-6 flex flex-col gap-2">
            <div class="flex items-center justify-between px-1">
              <span class="font-data text-[10px] text-outline font-bold uppercase tracking-wider">
                {{ t('match.pitchTitulars') }}
              </span>
              <span class="font-data text-[10px] text-primary">
                {{
                  selectedOutgoingId
                    ? t('match.playerOutgoing', { name: playerName(selectedOutgoingId) })
                    : t('match.clickToExit')
                }}
              </span>
            </div>

            <div
              class="relative w-full rounded-2xl bg-surface-container-lowest border border-outline-variant/20 p-2 overflow-hidden flex justify-center shadow-inner"
            >
              <FootballPitch
                class="w-full max-w-[320px] h-[380px] select-none"
                orientation="vertical"
                interactive
                :players="pitchPlayers"
                :selected-player-id="selectedOutgoingId"
                @select-player="(id) => emit('select-outgoing', id)"
              />
            </div>
          </div>

          <div class="md:col-span-6 flex flex-col gap-2">
            <div class="flex items-center justify-between px-1">
              <span class="font-data text-[10px] text-outline font-bold uppercase tracking-wider">
                {{ t('match.benchReservas') }}
              </span>
              <span class="font-data text-[10px] text-secondary">
                {{
                  selectedIncomingId
                    ? t('match.playerIncoming', { name: playerName(selectedIncomingId) })
                    : t('match.clickToEnter')
                }}
              </span>
            </div>

            <div class="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-1">
              <div
                v-for="playerId in substitutes"
                :key="playerId"
                class="p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2"
                :class="
                  selectedIncomingId === playerId
                    ? 'bg-secondary/15 border-secondary shadow-sm'
                    : 'bg-surface-container border-outline-variant/10 hover:bg-surface-container-high'
                "
                @click="emit('select-incoming', playerId)"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <div
                    class="w-7 h-7 rounded-full bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-center font-data text-xs text-secondary font-bold shrink-0"
                  >
                    {{ getShirtNumber(playerId) }}
                  </div>
                  <div class="flex flex-col min-w-0">
                    <span class="font-headline text-xs font-bold text-on-surface truncate">
                      {{ playerName(playerId) }}
                    </span>
                    <span class="font-data text-[10px] text-on-surface-variant">
                      {{ getPosition(playerId) }}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-data text-[10px] text-primary font-bold">
                    {{ getCondition(playerId) }}%
                  </span>
                  <span
                    class="px-2 py-0.5 rounded font-data text-[10px] font-bold"
                    :class="
                      selectedIncomingId === playerId
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-surface-container-highest text-on-surface'
                    "
                  >
                    {{
                      selectedIncomingId === playerId ? t('match.subChosen') : t('match.subPick')
                    }}
                  </span>
                </div>
              </div>

              <div
                v-if="!substitutes.length"
                class="text-xs text-on-surface-variant p-4 text-center italic"
              >
                {{ t('match.noSubsAvailable') }}
              </div>
            </div>
          </div>
        </div>

        <!-- TELEMETRIA DE IMPACTO PROJETADO -->
        <div
          class="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 flex flex-col gap-1 mt-1"
        >
          <span class="font-data text-[10px] text-outline uppercase tracking-wider font-bold">
            {{ t('match.projectedImpact') }}
          </span>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5">
              <span class="material-symbols-outlined text-primary text-[20px]">trending_up</span>
              <span class="font-headline text-xs text-primary font-bold">
                {{ projectedImpactTitle }}
              </span>
            </div>
            <span class="font-data text-[10px] text-on-surface-variant">
              {{ subPairLabel }}
            </span>
          </div>
          <p class="font-body text-xs text-on-surface-variant leading-relaxed">
            {{ projectedImpactDescription }}
          </p>
        </div>
      </div>

      <!-- Footer do Drawer -->
      <div class="pt-4 border-t border-outline-variant/15 flex items-center justify-between gap-3">
        <button
          type="button"
          class="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface font-headline text-xs font-bold transition-colors"
          @click="emit('close')"
        >
          {{ t('common.cancel') }}
        </button>

        <button
          type="button"
          class="flex-1 py-2.5 px-6 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline text-xs uppercase font-bold tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          :disabled="!selectedOutgoingId || !selectedIncomingId"
          @click="emit('confirm')"
        >
          <span class="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{{ t('match.confirmSub') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Formation } from '@eleven/shared-types'
import FootballPitch, { type PitchPlayer } from '@/components/app/FootballPitch.vue'
import type { TacticalPreset } from '@/utils/matchPitchSlots'

defineProps<{
  currentMinute: number
  remainingSubs: number
  formation: string
  formations: Formation[]
  tacticalStyle: string | undefined
  presets: TacticalPreset[]
  activePresetId: string
  error: string
  pitchPlayers: PitchPlayer[]
  substitutes: string[]
  selectedOutgoingId: string
  selectedIncomingId: string
  projectedImpactTitle: string
  subPairLabel: string
  projectedImpactDescription: string
  playerName: (playerId: string) => string
  getShirtNumber: (playerId: string) => number
  getPosition: (playerId: string) => string
  getCondition: (playerId: string) => number
}>()

const emit = defineEmits<{
  close: []
  'formation-change': [event: Event]
  'apply-preset': [preset: TacticalPreset]
  'select-outgoing': [playerId: string]
  'select-incoming': [playerId: string]
  confirm: []
}>()

const { t } = useI18n()
</script>
