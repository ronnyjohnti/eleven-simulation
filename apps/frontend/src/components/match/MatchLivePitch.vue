<template>
  <section ref="frame" class="pitch-frame items-center justify-center min-h-0">
    <div
      class="pitch relative bg-[#0c1813] rounded-xl overflow-hidden border border-[#1b3d2c]"
      :class="{ portrait: isPortrait }"
    >
      <svg
        class="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        :viewBox="isPortrait ? '0 0 625 1000' : '0 0 1000 625'"
      >
        <g :transform="isPortrait ? 'translate(625 0) rotate(90)' : undefined">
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
        </g>
      </svg>

      <div
        v-for="opponent in opponents"
        :key="opponent.id"
        class="token flex flex-col items-center opacity-80"
        :style="placeOf(opponent)"
        :title="opponent.name"
      >
        <div
          class="w-6 h-6 rounded-full bg-surface-container-lowest border border-error/60 grid place-items-center font-data text-[9px] font-bold text-error"
        >
          {{ opponent.number ?? opponent.position }}
        </div>
      </div>

      <button
        v-for="player in starters"
        :key="player.id"
        type="button"
        class="token group flex flex-col items-center"
        :class="canChange ? 'cursor-pointer' : 'cursor-default'"
        :style="placeOf(player)"
        :title="player.name"
        :disabled="!canChange"
        @click="emit('click-player', player.id)"
      >
        <span
          class="relative w-8 h-8 rounded-full bg-surface-container-lowest border-2 grid place-items-center font-data text-[11px] font-bold text-on-surface shadow-lg transition-transform group-enabled:group-hover:scale-110"
          :class="
            player.isWarning
              ? 'border-tertiary-container'
              : player.isStar
                ? 'border-primary ring-2 ring-primary/40'
                : 'border-primary/60'
          "
        >
          {{ player.number ?? player.position }}
          <span
            v-if="player.yellowCards > 0"
            class="absolute -top-1 -right-1 w-2.5 h-3.5 bg-tertiary-container rounded-xs"
            :title="t('match.cards.yellow')"
          />
          <span
            v-if="player.goals > 0"
            class="absolute -top-2 -left-2 rounded-full bg-surface-container-lowest material-symbols-outlined material-symbols-filled text-[16px] text-on-surface"
            :title="t('match.postMatch.actionGoal')"
            >sports_soccer</span
          >
        </span>
        <span
          class="mt-0.5 px-1.5 rounded bg-surface-container-high/90 text-[11px] font-semibold text-on-surface whitespace-nowrap"
        >
          {{ player.shortName }}
        </span>
        <span class="mt-0.5 flex items-center gap-1">
          <RatingBadge class="!px-1 !py-0 !text-[10px]" :rating="player.rating" />
          <span
            v-if="player.condition !== null"
            class="px-1 rounded bg-surface-container-lowest/90 font-data text-[10px] font-bold"
            :class="CONDITION_TEXT[conditionLevel(player.condition)]"
            :title="t('match.screen.condition')"
          >
            {{ player.condition }}%
          </span>
        </span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import RatingBadge from '@/components/app/RatingBadge.vue'
import type { MatchToken } from '@/composables/useMatchTeams'
import { conditionLevel } from '@/utils/condition'

const CONDITION_TEXT = {
  secure: 'text-primary',
  warning: 'text-tertiary-container',
  critical: 'text-error',
}

defineProps<{
  passingLines: boolean
  heatMap: boolean
  starters: MatchToken[]
  opponents: MatchToken[]
  canChange: boolean
}>()

const emit = defineEmits<{ 'click-player': [playerId: string] }>()

const { t } = useI18n()

/** In a tall space the pitch stands up, with the own goal at the bottom. */
const isPortrait = ref(false)
const frame = useTemplateRef<HTMLElement>('frame')
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width = 0, height = 0 } = entry?.contentRect ?? {}
    if (width > 0) isPortrait.value = height > width
  })
  if (frame.value) observer.observe(frame.value)
})
onBeforeUnmount(() => observer?.disconnect())

const placeOf = ({ x, y }: MatchToken) =>
  isPortrait.value
    ? { left: `${100 - y}%`, top: `${x}%` }
    : { left: `${x}%`, top: `${y}%` }
</script>

<style scoped>
.pitch-frame {
  container-type: size;
}
/* The largest pitch that fits in the space, in either direction */
.pitch {
  width: min(100cqw, 160cqh);
  height: min(100cqh, 72cqw);
}
.pitch.portrait {
  width: min(100cqw, 66cqh);
  height: min(100cqh, 155cqw);
}
.token {
  position: absolute;
  transform: translate(-50%, -50%);
}
</style>
