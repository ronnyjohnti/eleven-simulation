<template>
  <nav class="topnav" aria-label="Navegação principal">
    <!-- Linha 1: escudo real, clube, data e ações (desktop) -->
    <div class="topbar">
      <div class="left">
        <ClubCrest :club="club" :club-id="club?.id" :size="24" />
        <span v-if="club" class="club-name">{{ club.name }}</span>
        <span class="date"
          >{{ formattedDate }}<template v-if="matchday"> • Rodada {{ matchday }}</template></span
        >
      </div>
      <div class="right">
        <button class="mini-action" :disabled="advancing" @click="$emit('advance')">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
          <span>{{ t('inbox.advanceWeek') }}</span>
        </button>
        <button
          class="mini-action"
          :aria-label="t('common.toggleTheme') || 'Alternar tema'"
          @click="theme.toggleTheme()"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 3a6 6 0 0 0 9 9c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9Z" />
          </svg>
          <span>{{ theme.activeTheme === 'dark' ? 'Claro' : 'Escuro' }}</span>
        </button>
        <button class="mini-action" @click="$emit('back')">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          <span>{{ t('common.back') }}</span>
        </button>
      </div>
    </div>

    <!-- Linha 2: navegação com ícones + legenda -->
    <div class="inner">
      <RouterLink
        v-for="item in navItems"
        :key="item.routeName"
        :to="{ name: item.routeName }"
        class="nav-item"
        :class="{ active: $route.name === item.routeName }"
        :aria-label="t(item.labelKey)"
      >
        <span class="icon" aria-hidden="true">
          <component :is="item.icon" />
        </span>
        <span class="label">{{ t(item.labelKey) }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useThemeStore } from '@/stores/useThemeStore'
import type { Club } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

const props = defineProps<{
  club?: Club | null | undefined
  currentDate?: string | undefined
  matchday?: number | string | undefined
  advancing?: boolean
}>()

defineEmits<{
  (e: 'back'): void
  (e: 'advance'): void
}>()

const { t, d } = useI18n()
const theme = useThemeStore()

const formattedDate = computed(() => {
  if (!props.currentDate) return ''
  try {
    return d(new Date(props.currentDate), 'short')
  } catch {
    return new Date(props.currentDate).toLocaleDateString()
  }
})

// Simple inline SVG icon components (no emoji, no external lib) — 16px para topo compacto
function svgIcon(pathD: string) {
  return () =>
    h(
      'svg',
      {
        viewBox: '0 0 24 24',
        width: '16',
        height: '16',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      [h('path', { d: pathD })],
    )
}

function svgIconMulti(paths: string[]) {
  return () =>
    h(
      'svg',
      {
        viewBox: '0 0 24 24',
        width: '16',
        height: '16',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      paths.map((d) => h('path', { d })),
    )
}

const navItems = [
  {
    routeName: 'inbox',
    labelKey: 'nav.inbox',
    icon: svgIcon('M4 4h16v12H5.17L4 17.17V4z M8 9h8 M8 13h5'),
  },
  {
    routeName: 'squad',
    labelKey: 'nav.squad',
    icon: svgIconMulti([
      'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
      'M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
      'M22 21v-2a4 4 0 0 0-3-3.87',
      'M16 3.13a4 4 0 0 1 0 7.75',
    ]),
  },
  {
    routeName: 'tactics',
    labelKey: 'nav.tactics',
    icon: svgIcon('M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z'),
  },
  {
    routeName: 'training',
    labelKey: 'nav.training',
    icon: svgIcon(
      'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.5.5 0 0 1-.96 0L9.93 2.18a.5.5 0 0 0-.96 0l-2.35 8.36A2 2 0 0 1 4.69 12H2',
    ),
  },
  {
    routeName: 'transfers',
    labelKey: 'nav.transfers',
    icon: svgIconMulti(['M8 7h12m0 0l-4-4m4 4l-4 4', 'M16 17H4m0 0l4 4m-4-4l4-4']),
  },
  {
    routeName: 'scout',
    labelKey: 'nav.scout',
    icon: svgIcon(
      'M10 13a5 5 0 0 0 7.07 0l3.5 3.5a1 1 0 0 1-1.41 1.41l-3.5-3.5A5 5 0 0 0 10 13z M13.5 10.5h.01',
    ),
  },
  {
    routeName: 'youth',
    labelKey: 'nav.youth',
    icon: svgIconMulti([
      'M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
      'M13 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8',
      'M19 8v6',
      'M22 11v2',
    ]),
  },
  {
    routeName: 'finances',
    labelKey: 'nav.finances',
    icon: svgIconMulti(['M12 8v8', 'M8 12h8', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20']),
  },
  {
    routeName: 'competitions',
    labelKey: 'nav.competitions',
    icon: svgIcon(
      'M6 9H4.5a2.5 2.5 0 0 1 0-5H6 M18 9h1.5a2.5 2.5 0 0 0 0-5H18 M4 22h16 M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22 M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22 M18 2H6v9a6 6 0 0 0 12 0V2Z',
    ),
  },
  {
    routeName: 'staff',
    labelKey: 'nav.staff',
    icon: svgIconMulti([
      'M14 19a6 6 0 0 0-12 0',
      'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
      'M22 19a6 6 0 0 0-6-6H17',
    ]),
  },
  {
    routeName: 'history',
    labelKey: 'nav.history',
    icon: svgIconMulti([
      'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
      'M3 3v5h5',
      'M12 7v5l4 2',
    ]),
  },
  {
    routeName: 'settings',
    labelKey: 'nav.settings',
    icon: svgIconMulti([
      'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    ]),
  },
]
</script>

<style scoped>
.topnav {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  /* no máximo duas linhas no topo: topbar (40px) + nav (52px) */
  max-height: 96px;
  overflow-y: hidden;
  display: flex;
  flex-direction: column;
}
.topbar {
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  gap: 12px;
}
.topbar .left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.topbar .club-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
}
.topbar .club-short {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.topbar .date {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.topbar .right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.mini-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 500;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
}
.mini-action:hover {
  border-color: var(--color-accent);
}
.mini-action:disabled {
  cursor: wait;
  opacity: 0.6;
}
.inner {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  overflow-x: auto;
  overflow-y: hidden;
  flex-wrap: nowrap;
  scrollbar-width: thin;
  white-space: nowrap;
  flex-shrink: 0;
}
.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 56px;
  padding: 4px 6px;
  border-radius: var(--radius-control);
  color: var(--color-text-secondary);
  text-decoration: none;
  border: 1px solid transparent;
  transition:
    background 150ms ease,
    color 150ms ease,
    border-color 150ms ease,
    transform 150ms ease;
}
.nav-item:hover {
  background: var(--color-surface-muted);
  color: var(--color-text);
  transform: translateY(-1px);
}
.nav-item.active {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-color: var(--color-primary);
}
.nav-item.active .label {
  color: var(--color-on-primary);
}
.icon {
  display: grid;
  place-items: center;
  line-height: 0;
}
.label {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  text-align: center;
  color: inherit;
  white-space: nowrap;
}
.spacer {
  flex: 1;
}
.nav-item.action {
  background: var(--color-surface);
  border-color: var(--color-border);
  cursor: pointer;
}
.nav-item.action:hover {
  border-color: var(--color-accent);
}

@media (max-width: 900px) {
  .inner {
    gap: 2px;
  }
  .nav-item {
    min-width: 60px;
    padding: 6px 8px;
  }
  .label {
    font-size: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-item {
    transition: none;
  }
  .nav-item:hover {
    transform: none;
  }
}
</style>
