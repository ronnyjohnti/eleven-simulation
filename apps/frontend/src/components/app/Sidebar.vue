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
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary-container flex items-center justify-center shadow-lg shadow-primary/20">
            <span class="material-symbols-outlined text-on-primary text-[20px] font-bold">sports_soccer</span>
          </div>
          <div class="flex flex-col">
            <span class="font-headline-sm text-base tracking-tight text-on-surface leading-none">
              Eleven<span class="text-primary">OS</span>
            </span>
            <span class="font-label-xs text-[10px] text-outline tracking-widest uppercase mt-0.5">
              Sim Engine
            </span>
          </div>
        </div>
        <button
          type="button"
          class="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
          aria-label="Fechar menu"
          @click="$emit('close')"
        >
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <!-- Navigation Groups -->
      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu principal">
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
              :class="
                isActive(item.routeName)
                  ? 'bg-surface-container-high text-primary font-semibold shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              "
              @click="$emit('close')"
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
            <span class="font-label-md text-xs text-on-surface truncate">{{ managerName }}</span>
            <span class="font-label-xs text-[10px] text-primary">Contrato Ativo</span>
          </div>
        </div>
        <button
          type="button"
          class="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors shrink-0"
          title="Voltar para Saves"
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

interface Props {
  unreadCount?: number
  managerName?: string
  mobileOpen?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  managerName: 'Treinador Principal',
  mobileOpen: false,
})

defineEmits<{
  (e: 'back'): void
  (e: 'close'): void
}>()

const route = useRoute()

const managerInitials = computed(() => {
  const parts = props.managerName.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return props.managerName.slice(0, 2).toUpperCase() || 'TP'
})

const navGroups = [
  {
    title: 'Principal',
    items: [
      { routeName: 'inbox', label: 'Caixa de Entrada', icon: 'inbox' },
      { routeName: 'calendar', label: 'Calendário', icon: 'calendar_month' },
    ],
  },
  {
    title: 'Futebol',
    items: [
      { routeName: 'squad', label: 'Elenco', icon: 'groups' },
      { routeName: 'tactics', label: 'Táticas', icon: 'schema' },
      { routeName: 'training', label: 'Treinamento', icon: 'fitness_center' },
      { routeName: 'youth', label: 'Base & Jovens', icon: 'sports_soccer' },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { routeName: 'transfers', label: 'Transferências', icon: 'swap_horiz' },
      { routeName: 'scout', label: 'Olheiros', icon: 'radar' },
      { routeName: 'finances', label: 'Finanças', icon: 'payments' },
      { routeName: 'competitions', label: 'Competições', icon: 'emoji_events' },
    ],
  },
  {
    title: 'Clube',
    items: [
      { routeName: 'staff', label: 'Comissão Técnica', icon: 'badge' },
      { routeName: 'history', label: 'Histórico', icon: 'history' },
      { routeName: 'settings', label: 'Configurações', icon: 'settings' },
    ],
  },
]

function isActive(routeName: string): boolean {
  if (route.name === routeName) return true
  if (routeName === 'competitions' && route.name === 'standings') return true
  return false
}
</script>
