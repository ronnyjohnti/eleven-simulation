<template>
  <footer
    class="flex items-center gap-2 lg:gap-3 px-3 lg:px-5 py-2 bg-surface-container-low border-t border-outline-variant/15"
  >
    <template v-if="isLive">
      <button
        type="button"
        class="w-10 h-10 shrink-0 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-primary grid place-items-center cursor-pointer"
        :title="t(isPaused ? 'match.resumeMatch' : 'match.pauseMatch')"
        :aria-label="t(isPaused ? 'match.resumeMatch' : 'match.pauseMatch')"
        @click="$emit('toggle-playback')"
      >
        <span class="material-symbols-outlined material-symbols-filled text-[24px]">
          {{ isPaused ? 'play_arrow' : 'pause' }}
        </span>
      </button>
    </template>
    <SegmentedControl
      :aria-label="t('match.screen.speed')"
      :options="speeds"
      :model-value="duration"
      @update:model-value="$emit('set-speed', $event)"
    />

    <div class="hidden lg:flex items-center gap-1">
      <button
        v-for="layer in layers"
        :key="layer.id"
        type="button"
        class="w-9 h-9 rounded-lg grid place-items-center cursor-pointer"
        :class="
          layer.isOn
            ? 'bg-primary/15 text-primary'
            : 'text-on-surface-variant hover:bg-surface-container-high'
        "
        :aria-pressed="layer.isOn"
        :title="layer.label"
        :aria-label="layer.label"
        @click="$emit('toggle-layer', layer.id)"
      >
        <span class="material-symbols-outlined text-[20px]">{{ layer.icon }}</span>
      </button>
    </div>

    <p class="hidden lg:block flex-1 min-w-0 truncate text-xs text-on-surface-variant">
      <span class="font-bold text-primary">{{ t('match.latestEventPrefix') }}</span>
      {{ latestEventText || t('match.defaultEventText') }}
    </p>

    <div class="ml-auto flex items-center gap-2">
      <button
        v-if="canChange"
        type="button"
        class="h-10 flex items-center gap-1.5 px-3 lg:px-4 rounded-xl bg-primary text-on-primary text-xs font-bold hover:opacity-90 cursor-pointer"
        :aria-label="t('match.screen.openTactics')"
        @click="$emit('open-tactics')"
      >
        <span class="material-symbols-outlined text-[20px]">swap_horiz</span>
        <span class="hidden sm:inline">{{ t('match.screen.openTactics') }}</span>
      </button>
      <button
        type="button"
        class="h-10 flex items-center gap-1.5 px-3 lg:px-4 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold hover:bg-surface-container-highest cursor-pointer"
        :class="{ 'glow-action-btn': isLive }"
        :aria-label="t(isLive ? 'match.instantResult' : 'match.skipToEnd')"
        :title="isLive ? t('match.instantResultHint') : undefined"
        @click="$emit('skip-to-end')"
      >
        <span class="hidden sm:inline">
          {{ t(isLive ? 'match.instantResult' : 'match.skipToEnd') }}
        </span>
        <span class="material-symbols-outlined text-[20px]">fast_forward</span>
      </button>
      <button
        v-if="!isLive"
        type="button"
        class="glow-action-btn h-10 flex items-center gap-1.5 px-3 lg:px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
        @click="$emit('leave')"
      >
        {{ t('match.screen.leave') }}
      </button>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SegmentedControl from '@/components/app/SegmentedControl.vue'
import type { MatchDuration } from '@/stores/useMatchSettingsStore'
import { MATCH_SPEED_OPTIONS } from '@/utils/matchPitchSlots'

export type PitchLayer = 'passing' | 'heat'

const props = defineProps<{
  isLive: boolean
  isPaused: boolean
  duration: MatchDuration
  passingLines: boolean
  heatMap: boolean
  latestEventText: string
  canChange: boolean
}>()

defineEmits<{
  'toggle-playback': []
  'set-speed': [duration: MatchDuration]
  'toggle-layer': [layer: PitchLayer]
  'open-tactics': []
  'skip-to-end': []
  leave: []
}>()

const { t } = useI18n()

const speeds = computed(() =>
  MATCH_SPEED_OPTIONS.map(({ duration, label, labelKey }) => ({
    id: duration,
    label,
    title: t(labelKey),
  })),
)
const layers = computed(() => [
  {
    id: 'passing' as const,
    icon: 'timeline',
    label: t('match.passingLines'),
    isOn: props.passingLines,
  },
  { id: 'heat' as const, icon: 'blur_on', label: t('match.heatMaps'), isOn: props.heatMap },
])
</script>
