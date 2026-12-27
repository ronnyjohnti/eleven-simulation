<template>
  <SectionPanel :title="t('settings.appearance')" icon="palette">
    <h3 class="text-sm font-semibold text-on-surface">{{ t('settings.theme') }}</h3>
    <ChoiceButtons
      :label="t('settings.theme')"
      :options="themes"
      :model-value="themeStore.isCustom ? null : themeStore.preference"
      @update:model-value="themeStore.setPreference"
    />
    <h3 class="pt-3 text-sm font-semibold text-on-surface">{{ t('settings.customSkin.title') }}</h3>
    <p class="text-xs text-on-surface-variant">{{ t('settings.customSkin.desc') }}</p>
    <p v-if="themeStore.isCustom" class="flex items-center gap-2 text-sm text-on-surface">
      <span class="material-symbols-outlined text-[18px] text-primary">check_circle</span>
      {{ t('settings.customSkin.active') }}
    </p>
    <FileDrop :label="t('settings.customSkin.dropHere')" accept=".json" @select="importSkin" />
    <p
      v-if="message"
      class="text-sm"
      :class="message.type === 'success' ? 'text-primary' : 'text-error'"
      role="status"
    >
      {{ message.text }}
    </p>
    <div class="flex flex-wrap gap-2">
      <BaseButton variant="ghost" @click="exportTheme">
        {{ t('settings.customSkin.exportBtn') }}
      </BaseButton>
      <BaseButton v-if="themeStore.isCustom" variant="ghost" @click="removeSkin">
        {{ t('settings.customSkin.remove') }}
      </BaseButton>
    </div>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FileDrop from '@/components/app/FileDrop.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import { useThemeStore, type ThemePreference } from '@/stores/useThemeStore'
import { errorText } from '@/utils/gameText'
import ChoiceButtons from './ChoiceButtons.vue'

const THEMES: { id: ThemePreference; icon: string }[] = [
  { id: 'light', icon: 'light_mode' },
  { id: 'dark', icon: 'dark_mode' },
  { id: 'system', icon: 'devices' },
]

const { t } = useI18n()
const themeStore = useThemeStore()

const message = ref<{ type: 'success' | 'error'; text: string } | null>(null)
const themes = computed(() =>
  THEMES.map((theme) => ({ ...theme, label: t(`settings.themes.${theme.id}`) })),
)

function fail(cause: unknown) {
  message.value = {
    type: 'error',
    text: t('settings.customSkin.error', { error: errorText(cause) }),
  }
}

async function importSkin(file: File) {
  try {
    themeStore.importSkin(JSON.parse(await file.text()))
    message.value = { type: 'success', text: t('settings.customSkin.success') }
  } catch (cause) {
    fail(cause)
  }
}

function removeSkin() {
  themeStore.removeSkin()
  message.value = null
}

function exportTheme() {
  try {
    const content = JSON.stringify(themeStore.getThemeConfig(), null, 2)
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `eleven-theme-${themeStore.activeTheme}.json`
    link.click()
    URL.revokeObjectURL(url)
  } catch (cause) {
    fail(cause)
  }
}
</script>
