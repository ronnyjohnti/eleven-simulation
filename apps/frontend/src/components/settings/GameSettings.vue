<template>
  <SectionPanel :title="t('settings.game')" icon="sports_esports">
    <h3 class="text-sm font-semibold text-on-surface">{{ t('settings.language') }}</h3>
    <ChoiceButtons
      :label="t('settings.language')"
      :options="languages"
      :model-value="locale as SupportedLocale"
      @update:model-value="setAppLocale"
    />
    <h3 class="pt-3 text-sm font-semibold text-on-surface">
      {{ t('settings.matchDuration.label') }}
    </h3>
    <p class="text-xs text-on-surface-variant">{{ t('settings.matchDuration.hint') }}</p>
    <ChoiceButtons
      :label="t('settings.matchDuration.label')"
      :options="durations"
      :model-value="matchSettings.duration"
      @update:model-value="matchSettings.setDuration"
    />
    <h3 class="pt-3 text-sm font-semibold text-on-surface">{{ t('guide.title') }}</h3>
    <p class="text-xs text-on-surface-variant">{{ t('guide.settingsHint') }}</p>
    <ChoiceButtons
      :label="t('guide.title')"
      :options="guideOptions"
      :model-value="guide.isShown ? 'shown' : 'hidden'"
      @update:model-value="guide.setShown($event === 'shown')"
    />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SupportedLocale } from '@eleven/localization'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { setAppLocale } from '@/i18n'
import { useGuideStore } from '@/stores/useGuideStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import ChoiceButtons from './ChoiceButtons.vue'

const LANGUAGES: SupportedLocale[] = ['pt-BR', 'en-US', 'es-ES']
const DURATIONS: { id: MatchDuration; key: string; icon: string }[] = [
  { id: 'very-fast', key: 'veryFast', icon: 'fast_forward' },
  { id: 'fast', key: 'fast', icon: 'speed' },
  { id: 'normal', key: 'normal', icon: 'play_arrow' },
  { id: 'slow', key: 'slow', icon: 'slow_motion_video' },
]

const { t, locale } = useI18n()
const matchSettings = useMatchSettingsStore()
const guide = useGuideStore()

const guideOptions = computed(() => [
  { id: 'shown' as const, label: t('guide.show'), icon: 'explore' },
  { id: 'hidden' as const, label: t('guide.hide'), icon: 'visibility_off' },
])

const languages = computed(() =>
  LANGUAGES.map((id) => ({ id, label: t(`settings.languages.${id}`), icon: 'language' })),
)
const durations = computed(() =>
  DURATIONS.map(({ id, key, icon }) => ({ id, icon, label: t(`settings.matchDuration.${key}`) })),
)
</script>
