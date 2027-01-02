import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useActiveDb } from '@/composables/useActiveDb'
import { forgetScreenStates } from '@/composables/useScreenState'
import {
  forgetScreens,
  isGameScreen,
  rememberedQuery,
  rememberScreen,
} from '@/utils/screenMemory'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'saves',
    component: () => import('@/views/SavesView.vue'),
  },
  {
    path: '/patch-editor',
    name: 'patch-editor',
    component: () => import('@/views/PatchEditorView.vue'),
  },
  {
    path: '/new-save',
    name: 'new-save',
    component: () => import('@/views/NewSaveView.vue'),
  },
  {
    path: '/settings',
    name: 'app-settings',
    component: () => import('@/views/SettingsView.vue'),
  },
  {
    path: '/game',
    component: () => import('@/views/GameLayout.vue'),
    children: [
      {
        path: '',
        alias: 'home',
        name: 'home',
        component: () => import('@/views/HomeView.vue'),
      },
      {
        path: 'inbox',
        name: 'inbox',
        component: () => import('@/views/InboxView.vue'),
      },
      {
        path: 'squad',
        name: 'squad',
        component: () => import('@/views/SquadView.vue'),
      },
      {
        path: 'tactics',
        name: 'tactics',
        component: () => import('@/views/TacticsView.vue'),
      },
      {
        path: 'transfers',
        name: 'transfers',
        component: () => import('@/views/TransfersView.vue'),
      },
      {
        path: 'finances',
        name: 'finances',
        component: () => import('@/views/FinancesView.vue'),
      },
      {
        path: 'competitions',
        name: 'competitions',
        component: () => import('@/views/CompetitionsView.vue'),
      },
      {
        path: 'staff',
        name: 'staff',
        component: () => import('@/views/StaffView.vue'),
      },
      {
        path: 'history',
        name: 'history',
        component: () => import('@/views/HistoryView.vue'),
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/SettingsView.vue'),
      },
      {
        path: 'calendar',
        name: 'calendar',
        component: () => import('@/views/CalendarView.vue'),
      },
      {
        path: 'standings',
        name: 'standings',
        redirect: { name: 'competitions', query: { tab: 'table' } },
      },
      {
        path: 'training',
        name: 'training',
        component: () => import('@/views/TrainingView.vue'),
      },
      {
        path: 'scout',
        name: 'scout',
        component: () => import('@/views/ScoutView.vue'),
      },
      {
        path: 'youth',
        name: 'youth',
        component: () => import('@/views/YouthView.vue'),
      },
      {
        path: 'match/:id',
        name: 'match',
        component: () => import('@/views/MatchView.vue'),
      },
      {
        path: 'player/:id',
        name: 'player',
        component: () => import('@/views/PlayerView.vue'),
      },
      {
        path: 'club/:id',
        name: 'club',
        component: () => import('@/views/ClubView.vue'),
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

// The career is closed on the way out, so its screens only open again through the list of careers
router.beforeEach((to) => {
  const { activeSaveId } = useActiveDb()
  return isGameScreen(to.path) && !activeSaveId.value ? { name: 'saves' } : undefined
})

// Coming back to a screen shows it as it was left, with the same tab and filters
router.beforeEach((to, from) => {
  const query = isGameScreen(to.path) ? rememberedQuery(to, from) : undefined
  return query ? { path: to.path, query, hash: to.hash } : undefined
})
router.afterEach((to) => {
  if (isGameScreen(to.path)) return rememberScreen(to)
  forgetScreens()
  forgetScreenStates()
})
