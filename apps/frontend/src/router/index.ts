import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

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
        component: () => import('@/views/StandingsView.vue'),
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
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/RegisterView.vue'),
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
