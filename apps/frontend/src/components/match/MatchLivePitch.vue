<template>
  <section
    class="relative w-full rounded-2xl bg-surface-container-lowest border border-outline-variant/15 p-4 lg:p-5 shadow-2xl overflow-hidden"
  >
    <!-- Header da Prancha Tática -->
    <div
      class="flex flex-wrap items-center justify-between pb-3 mb-2 gap-3 border-b border-outline-variant/10"
    >
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-[20px]">sports</span>
        <span class="font-headline text-sm font-bold text-on-surface">
          {{ t('match.tacticalRadar') }}
        </span>
        <span
          class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-secondary font-data text-xs font-semibold"
        >
          {{ formation }} {{ styleLabel }}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="px-3 py-1 rounded-lg font-data text-xs transition-colors font-semibold"
          :class="
            passingLines
              ? 'bg-surface-container-high text-primary border border-primary/30'
              : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
          "
          @click="emit('toggle-passing-lines')"
        >
          {{ t('match.passingLines', { state: passingLines ? 'ON' : 'OFF' }) }}
        </button>
        <button
          type="button"
          class="px-3 py-1 rounded-lg font-data text-xs transition-colors font-semibold"
          :class="
            heatMap
              ? 'bg-surface-container-high text-secondary border border-secondary/30'
              : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
          "
          @click="emit('toggle-heat-map')"
        >
          {{ t('match.heatMaps', { state: heatMap ? 'ON' : 'OFF' }) }}
        </button>
      </div>
    </div>

    <!-- CAMPO DE FUTEBOL HORIZONTAL EM SVG ESTILO BROADCAST -->
    <div
      class="relative w-full aspect-[16/10] bg-[#0c1813] rounded-xl overflow-hidden flex items-center justify-center shadow-inner border border-[#1b3d2c]"
    >
      <svg
        class="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        viewBox="0 0 1000 625"
      >
        <rect x="0" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
        <rect x="250" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
        <rect x="500" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />
        <rect x="750" y="0" width="125" height="625" fill="#0d1b15" opacity="0.6" />

        <rect
          x="30"
          y="25"
          width="940"
          height="575"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <line x1="500" y1="25" x2="500" y2="600" stroke="#25543c" stroke-width="2.5" />
        <circle cx="500" cy="312.5" r="95" fill="none" stroke="#25543c" stroke-width="2.5" />
        <circle cx="500" cy="312.5" r="4" fill="#25543c" />

        <rect
          x="30"
          y="145"
          width="160"
          height="335"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <rect
          x="30"
          y="215"
          width="60"
          height="195"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <path
          d="M 190 260 A 90 90 0 0 1 190 365"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <rect x="10" y="270" width="20" height="85" fill="none" stroke="#25543c" stroke-width="2" />

        <rect
          x="810"
          y="145"
          width="160"
          height="335"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <rect
          x="910"
          y="215"
          width="60"
          height="195"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <path
          d="M 810 260 A 90 90 0 0 0 810 365"
          fill="none"
          stroke="#25543c"
          stroke-width="2.5"
        />
        <rect
          x="970"
          y="270"
          width="20"
          height="85"
          fill="none"
          stroke="#25543c"
          stroke-width="2"
        />

        <g v-if="passingLines" class="transition-opacity duration-300">
          <path
            d="M 680 312 Q 740 210 790 150"
            fill="none"
            stroke="#75ff9e"
            stroke-width="2.5"
            stroke-dasharray="6,4"
            opacity="0.8"
          />
          <path
            d="M 680 312 Q 780 320 860 312"
            fill="none"
            stroke="#75ff9e"
            stroke-width="3"
            stroke-dasharray="4,4"
            opacity="0.9"
          />
          <path
            d="M 520 220 L 680 312"
            fill="none"
            stroke="#8dcdff"
            stroke-width="2"
            opacity="0.6"
          />
          <path
            d="M 520 400 L 680 312"
            fill="none"
            stroke="#8dcdff"
            stroke-width="2"
            opacity="0.6"
          />
          <circle cx="735" cy="315" r="4.5" fill="#ffbd45" class="animate-ping" />
        </g>

        <g v-if="heatMap" class="transition-opacity duration-300 pointer-events-none">
          <ellipse
            cx="720"
            cy="310"
            rx="140"
            ry="90"
            fill="#75ff9e"
            opacity="0.16"
            filter="blur(20px)"
          />
          <ellipse
            cx="850"
            cy="300"
            rx="100"
            ry="70"
            fill="#ffbd45"
            opacity="0.2"
            filter="blur(25px)"
          />
          <ellipse
            cx="620"
            cy="420"
            rx="120"
            ry="80"
            fill="#00affe"
            opacity="0.14"
            filter="blur(20px)"
          />
        </g>
      </svg>

      <!-- TOKENS DOS JOGADORES -->
      <div
        v-for="p in starters"
        :key="p.id"
        class="absolute select-none cursor-pointer group"
        :style="{ left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%, -50%)' }"
        @click="emit('click-player', p.id)"
      >
        <div class="flex flex-col items-center">
          <div
            class="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-container-lowest border flex items-center justify-center shadow-lg transition-all group-hover:scale-125"
            :class="
              p.isWarning
                ? 'border-tertiary-container shadow-tertiary-container/40'
                : p.isStar
                  ? 'border-primary ring-2 ring-primary/40 shadow-primary/30'
                  : 'border-outline-variant/40'
            "
          >
            <span
              class="font-data text-xs font-bold"
              :class="p.isWarning ? 'text-tertiary-container' : 'text-primary'"
            >
              {{ p.number }}
            </span>

            <span
              v-if="p.yellowCards > 0"
              class="absolute -top-1 -right-1 w-2.5 h-3.5 bg-tertiary-container rounded-xs shadow-sm"
              :title="t('match.postMatch.actionYellowCard')"
            />
          </div>

          <span
            class="mt-1 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold shadow-sm whitespace-nowrap"
            :class="
              p.isWarning
                ? 'bg-error-container text-on-error-container'
                : p.isStar
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high/90 text-on-surface'
            "
          >
            {{ p.name }} {{ p.goals > 0 ? '⚽' : '' }}
          </span>

          <div class="flex items-center gap-1 mt-0.5">
            <span
              class="px-1 rounded font-data text-[9px] font-bold"
              :class="
                p.rating >= 7.5
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-highest text-secondary'
              "
            >
              {{ p.rating.toFixed(1) }}
            </span>
            <span
              v-if="p.condition < 75"
              class="px-1 rounded font-data text-[9px] bg-tertiary-container text-on-tertiary font-bold"
            >
              {{ p.condition }}%
            </span>
          </div>
        </div>
      </div>

      <!-- TOKENS DO ADVERSÁRIO -->
      <div
        v-for="opp in opponents"
        :key="opp.id"
        class="absolute select-none pointer-events-none opacity-80"
        :style="{ left: `${opp.x}%`, top: `${opp.y}%`, transform: 'translate(-50%, -50%)' }"
      >
        <div
          class="w-7 h-7 rounded-full bg-surface-container-lowest border border-error/50 flex items-center justify-center shadow-md"
        >
          <span class="font-data text-[10px] text-error font-bold">{{ opp.number }}</span>
        </div>
      </div>

      <!-- HUD DE INFORMAÇÃO RÁPIDA DE LANCE -->
      <div
        class="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant/20 flex items-center gap-2 shadow-lg max-w-[90%]"
      >
        <span class="w-2 h-2 rounded-full bg-primary animate-ping shrink-0" />
        <span class="font-data text-xs text-on-surface truncate">
          {{ t('match.latestEventPrefix') }} {{ latestEventText || t('match.defaultEventText') }}
        </span>
      </div>
    </div>

    <!-- BARRA DE CONTROLE DA SIMULAÇÃO -->
    <div
      class="mt-4 pt-3 border-t border-outline-variant/10 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="w-10 h-10 rounded-xl bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center shadow-lg transition-transform active:scale-95 disabled:opacity-50"
          :title="isPaused ? t('match.resumeMatch') : t('match.pauseMatch')"
          @click="emit('toggle-playback')"
        >
          <span class="material-symbols-outlined text-[24px]">
            {{ isPaused ? 'play_arrow' : 'pause' }}
          </span>
        </button>

        <div
          class="flex items-center rounded-xl bg-surface-container p-1 gap-1 border border-outline-variant/15"
        >
          <button
            v-for="spd in speedOptions"
            :key="spd.label"
            type="button"
            class="px-2.5 py-1 rounded-lg font-data text-xs font-bold transition-all"
            :class="
              activeDuration === spd.duration
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            "
            :title="t(spd.labelKey)"
            @click="emit('set-speed', spd.duration)"
          >
            {{ spd.label }}
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button
          v-if="canSubstitute"
          type="button"
          class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-secondary font-headline text-xs font-bold transition-colors border border-outline-variant/20 shadow-sm"
          @click="emit('open-subs')"
        >
          <span class="material-symbols-outlined text-[18px]">swap_horiz</span>
          <span>{{ t('match.tacticalSubs') }}</span>
          <span
            v-if="hasFatiguedOrCardedPlayer"
            class="px-1.5 py-0.2 rounded-full bg-error text-on-error font-data text-[10px]"
          >
            {{ t('match.subAlert') }}
          </span>
        </button>

        <button
          type="button"
          class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-bright hover:bg-primary hover:text-on-primary text-on-surface font-headline text-xs font-bold transition-all duration-200 border border-outline-variant/20 shadow-md"
          @click="emit('skip-to-end')"
        >
          <span>{{ t('match.skipToEnd') }}</span>
          <span class="material-symbols-outlined text-[18px]">fast_forward</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatchDuration } from '@/stores/useMatchSettingsStore'

export interface PitchStarterToken {
  id: string
  number: number
  name: string
  position: string
  x: number
  y: number
  rating: number
  condition: number
  yellowCards: number
  goals: number
  isWarning: boolean
  isStar: boolean
}

defineProps<{
  formation: string
  styleLabel: string
  passingLines: boolean
  heatMap: boolean
  starters: PitchStarterToken[]
  opponents: Array<{ id: string; number: number; x: number; y: number }>
  latestEventText: string
  isPaused: boolean
  speedOptions: Array<{ label: string; labelKey: string; duration: MatchDuration }>
  activeDuration: MatchDuration
  canSubstitute: boolean
  hasFatiguedOrCardedPlayer: boolean
}>()

const emit = defineEmits<{
  'toggle-passing-lines': []
  'toggle-heat-map': []
  'click-player': [playerId: string]
  'toggle-playback': []
  'set-speed': [duration: MatchDuration]
  'open-subs': []
  'skip-to-end': []
}>()

const { t } = useI18n()
</script>
