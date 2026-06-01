<template>
  <div class="flex h-screen overflow-hidden bg-[var(--bg-main)]">
    <!-- Sidebar -->
    <aside class="w-64 bg-[var(--bg-panel)] border-r dark:border-gray-700 flex flex-col">
      <div class="p-6 border-b dark:border-gray-700">
        <h1 class="text-xl font-bold text-[var(--accent)]">Eleven</h1>
      </div>

      <nav class="flex-1 overflow-y-auto p-4 space-y-1">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.routeName }"
          class="flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors"
          :class="[
            $route.name === item.routeName
              ? 'bg-[var(--accent)] text-white'
              : 'text-[var(--text-secondary)] hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-[var(--text-primary)]'
          ]"
        >
          <component :is="item.icon" v-if="item.icon" class="mr-3 h-5 w-5" />
          {{ t(item.labelKey) }}
        </RouterLink>
      </nav>

      <div class="p-4 border-t dark:border-gray-700">
        <button
          @click="goToSaves"
          class="w-full flex items-center px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
        >
          {{ t('common.back') }}
        </button>
      </div>
    </aside>

    <!-- Main Content -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- Top Bar -->
      <header class="h-16 bg-[var(--bg-panel)] border-b dark:border-gray-700 flex items-center justify-between px-8 shrink-0">
        <div class="flex items-center gap-6">
          <div v-if="playerClub" class="flex flex-col">
            <span class="text-sm font-semibold text-[var(--text-primary)]">{{ playerClub.name }}</span>
            <span class="text-xs text-[var(--text-secondary)]">{{ playerClub.shortName }}</span>
          </div>
          <div class="h-8 w-px bg-gray-200 dark:bg-gray-700"></div>
          <div class="flex flex-col">
            <span class="text-sm font-semibold text-[var(--text-primary)]">{{ formattedDate }}</span>
            <span class="text-xs text-[var(--text-secondary)]">{{ t('calendar.title') }}</span>
          </div>
        </div>

        <div class="flex items-center gap-4">
          <button
            class="px-4 py-2 bg-[var(--accent)] text-white rounded-lg font-semibold hover:opacity-90 transition-opacity flex items-center gap-2"
            @click="advanceWeek"
          >
            <span>{{ t('inbox.advanceWeek') }}</span>
          </button>
        </div>
      </header>

      <!-- Page Content -->
      <main class="flex-1 overflow-y-auto p-8">
        <RouterView v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { useActiveDb } from '@/composables/useActiveDb'

const { t, d } = useI18n()
const saveStore = useSaveStore()
const router = useRouter()
const route = useRoute()
const { setActiveSaveId } = useActiveDb()

const playerClub = computed(() => saveStore.playerClub)
const currentDate = computed(() => saveStore.currentSave?.currentDate)

const formattedDate = computed(() => {
  if (!currentDate.value) return ''
  return d(new Date(currentDate.value), 'short')
})

const navItems = [
  { routeName: 'inbox', labelKey: 'nav.inbox' },
  { routeName: 'squad', labelKey: 'nav.squad' },
  { routeName: 'tactics', labelKey: 'nav.tactics' },
  { routeName: 'training', labelKey: 'nav.training' },
  { routeName: 'transfers', labelKey: 'nav.transfers' },
  { routeName: 'scout', labelKey: 'nav.scout' },
  { routeName: 'youth', labelKey: 'nav.youth' },
  { routeName: 'finances', labelKey: 'nav.finances' },
  { routeName: 'competitions', labelKey: 'nav.competitions' },
  { routeName: 'staff', labelKey: 'nav.staff' },
  { routeName: 'history', labelKey: 'nav.history' },
  { routeName: 'settings', labelKey: 'nav.settings' },
]

function goToSaves() {
  setActiveSaveId(null)
  router.push({ name: 'saves' })
}

function advanceWeek() {
  // logic to advance week will be implemented in the store
  alert('Avançando semana...')
}
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
