<template>
  <header
    class="sticky top-0 z-30 bg-surface-container-low border-b border-outline-variant/20 text-on-surface"
  >
    <div class="max-w-[1280px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'saves' }"
        class="flex items-center gap-2 font-headline-sm text-base tracking-tight min-w-0"
      >
        <span class="material-symbols-outlined text-[22px] text-primary">sports_soccer</span>
        <span class="truncate">Eleven Simulation</span>
      </RouterLink>
      <nav class="flex items-center gap-1" :aria-label="t('start.menu')">
        <RouterLink
          v-for="link in links"
          :key="link.name"
          :to="{ name: link.name }"
          class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors hover:bg-surface-container-high"
          :class="route.name === link.name ? 'text-primary' : 'text-on-surface-variant'"
          :aria-label="t(link.label)"
        >
          <span class="material-symbols-outlined text-[20px]">{{ link.icon }}</span>
          <span class="hidden sm:inline">{{ t(link.label) }}</span>
        </RouterLink>
        <button
          type="button"
          class="p-2 rounded-lg grid place-items-center text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
          :aria-label="t('common.toggleTheme')"
          :title="t('common.toggleTheme')"
          @click="theme.toggleTheme()"
        >
          <span class="material-symbols-outlined text-[20px]">
            {{ THEME_ICONS[theme.nextTheme] }}
          </span>
        </button>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { THEME_ICONS } from '@/utils/themeIcons'
import { useThemeStore } from '@/stores/useThemeStore'

const LINKS = [
  { name: 'patch-editor', label: 'patchEditor.title', icon: 'build' },
  { name: 'app-settings', label: 'settings.title', icon: 'settings' },
] as const

const { t } = useI18n()
const route = useRoute()
const theme = useThemeStore()

// The start screen has its own menu with them
const links = computed(() => (route.name === 'saves' ? [] : LINKS))
</script>
