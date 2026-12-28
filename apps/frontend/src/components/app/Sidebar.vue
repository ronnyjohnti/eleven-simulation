<template>
  <!-- Mobile backdrop -->
  <div
    v-if="mobileOpen"
    class="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
    @click="$emit('close')"
  />

  <aside
    class="fixed inset-y-0 left-0 z-50 w-64 bg-surface-container-lowest flex flex-col justify-between select-none border-r border-outline-variant/15 transition-transform duration-200 lg:translate-x-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
  >
    <div class="flex flex-col flex-1 min-h-0">
      <!-- Brand / Engine Header -->
      <div class="h-16 px-5 flex items-center justify-between border-b border-outline-variant/15 shrink-0">
        <RouterLink :to="{ name: 'home' }" class="flex items-center gap-3 hover:opacity-90 transition-opacity">
          <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary-container flex items-center justify-center shadow-lg shadow-primary/20">
            <span class="material-symbols-outlined text-on-primary text-[20px] font-bold">sports_soccer</span>
          </div>
          <div class="flex flex-col">
            <span class="font-headline-sm text-base tracking-tight text-on-surface leading-none">
              Eleven<span class="text-primary">OS</span>
            </span>
            <span class="font-label-xs text-[10px] text-outline tracking-widest uppercase mt-0.5">
              {{ t('sidebar.engineSubtitle') }}
            </span>
          </div>
        </RouterLink>
        <button
          type="button"
          class="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
          :aria-label="t('sidebar.closeMenu')"
          @click="$emit('close')"
        >
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <!-- Navigation Groups -->
      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5" :aria-label="t('nav.mainMenu')">
        <div v-for="group in navGroups" :key="group.title">
          <div class="px-3 mb-2 font-label-xs text-[10px] font-semibold uppercase tracking-widest text-outline">
            {{ group.title }}
          </div>
          <div class="space-y-1">
            <RouterLink
              v-for="item in group.items"
              :key="item.routeName"
              :to="{ name: item.routeName }"
              class="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all"
              :class="[
                isActive(item.routeName)
                  ? 'bg-surface-container-high text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
                isMatchLocked ? 'opacity-40 cursor-not-allowed' : ''
              ]"
              @click="(e) => { handleNavClick(e); if (!isMatchLocked) $emit('close') }"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="material-symbols-outlined text-[20px] shrink-0"
                  :class="isActive(item.routeName) ? 'text-primary' : ''"
                >
                  {{ item.icon }}
                </span>
                <span class="truncate">{{ item.label }}</span>
              </div>
              <span
                v-if="item.routeName === 'inbox' && unreadCount > 0"
                class="font-data-mono text-[11px] bg-primary/15 text-primary px-1.5 py-0.5 rounded font-bold shrink-0"
              >
                {{ unreadCount }}
              </span>
            </RouterLink>
          </div>
        </div>
      </nav>
    </div>

    <!-- Footer: Manager Profile & Exit -->
    <div class="p-3 border-t border-outline-variant/15 bg-surface-container-lowest shrink-0">
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center border border-primary/30 text-primary font-headline-sm text-xs shrink-0">
            {{ managerInitials }}
          </div>
          <div class="flex flex-col min-w-0">
            <span class="font-label-md text-xs text-on-surface truncate">{{ displayName }}</span>
            <span v-if="saveStore.currentSave?.manager?.dismissal" class="font-label-xs text-[10px] text-error">
              {{ t('sidebar.withoutClub') }}
            </span>
            <span v-else class="font-label-xs text-[10px] text-primary">{{ t('sidebar.activeContract') }}</span>
          </div>
        </div>
        <button
          type="button"
          class="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors shrink-0"
          :title="t('sidebar.backToSaves')"
          @click="$emit('back')"
        >
          <span class="material-symbols-outlined text-[18px]">logout</span>
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'

interface Props {
  unreadCount?: number
  managerName?: string
  mobileOpen?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  managerName: '',
  mobileOpen: false,
})

defineEmits<{
  (e: 'back'): void
  (e: 'close'): void
}>()

const { t } = useI18n()
const saveStore = useSaveStore()
const route = useRoute()
const liveMatch = useLiveMatchStore()

const isMatchLocked = computed(
  () => route.name === 'match' && (!liveMatch.finished || !liveMatch.pressResolved),
)

function handleNavClick(event: MouseEvent) {
  if (isMatchLocked.value) {
    event.preventDefault()
    event.stopPropagation()
    if (!liveMatch.finished) {
      window.alert(t('match.alerts.inProgress'))
    } else {
      window.alert(t('match.alerts.pressRequired'))
    }
  }
}

const displayName = computed(() => props.managerName || t('sidebar.manager'))

const managerInitials = computed(() => {
  const name = displayName.value.trim()
  const [first, second] = name.split(/\s+/)
  if (first && second) return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase()
  return name.slice(0, 2).toUpperCase() || 'TP'
})

const navGroups = computed(() => [
  {
    title: t('sidebar.groups.main'),
    items: [
      { routeName: 'home', label: t('nav.home'), icon: 'dashboard' },
      { routeName: 'inbox', label: t('nav.inbox'), icon: 'inbox' },
      { routeName: 'calendar', label: t('nav.calendar'), icon: 'calendar_month' },
    ],
  },
  {
    title: t('sidebar.groups.football'),
    items: [
      { routeName: 'squad', label: t('nav.squad'), icon: 'groups' },
      { routeName: 'tactics', label: t('nav.tactics'), icon: 'schema' },
      { routeName: 'training', label: t('nav.training'), icon: 'fitness_center' },
      { routeName: 'youth', label: t('nav.youth'), icon: 'sports_soccer' },
    ],
  },
  {
    title: t('sidebar.groups.management'),
    items: [
      { routeName: 'transfers', label: t('nav.transfers'), icon: 'swap_horiz' },
      { routeName: 'scout', label: t('nav.scout'), icon: 'radar' },
      { routeName: 'finances', label: t('nav.finances'), icon: 'payments' },
      { routeName: 'competitions', label: t('nav.competitions'), icon: 'emoji_events' },
    ],
  },
  {
    title: t('sidebar.groups.club'),
    items: [
      { routeName: 'staff', label: t('nav.staff'), icon: 'badge' },
      { routeName: 'history', label: t('nav.history'), icon: 'history' },
      { routeName: 'settings', label: t('nav.settings'), icon: 'settings' },
    ],
  },
])

function isActive(routeName: string): boolean {
  return route.name === routeName
}
</script>
