<template>
  <PageShell>
    <p v-if="loading || !club" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t(loading ? 'common.loading' : 'common.empty') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <ClubHero :club="club" />
      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />
      <ClubSquadGrid v-if="tab === 'squad'" :players="players" />
      <ClubCalendar v-else-if="tab === 'calendar'" :key="club.id" :club-id="club.id" />
      <ClubTrophies v-else :trophies="club.trophies ?? []" />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { calculatePlayerOverall } from '@/utils/playerPositions'
import PageShell from '@/components/base/PageShell.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import ClubCalendar from '@/components/calendar/ClubCalendar.vue'
import ClubHero from '@/components/club/ClubHero.vue'
import ClubSquadGrid from '@/components/club/ClubSquadGrid.vue'
import ClubTrophies from '@/components/club/ClubTrophies.vue'

const TABS = [
  { id: 'squad', icon: 'groups' },
  { id: 'calendar', icon: 'calendar_month' },
  { id: 'trophies', icon: 'emoji_events' },
] as const
type TabId = (typeof TABS)[number]['id']

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const club = ref<Club | null>(null)
const players = ref<Player[]>([])
const loading = ref(true)

const tabs = computed(() =>
  TABS.map((item) => ({ ...item, label: t(`clubView.tabs.${item.id}`) })),
)
const tab = computed<TabId>(() => TABS.find((item) => item.id === route.query.tab)?.id ?? 'squad')
function openTab(id: TabId) {
  void router.replace({ query: { ...route.query, tab: id } })
}

// Opponents link from one club straight to another, which keeps this same screen open
watch(
  () => (route.name === 'club' ? String(route.params.id) : null),
  async (clubId) => {
    if (!clubId) return
    const [loadedClub, clubPlayers] = await Promise.all([
      clubsRepo.getById(clubId),
      playersRepo.getByClubId(clubId),
    ])
    if (route.params.id !== clubId) return
    club.value = loadedClub ?? null
    players.value = clubPlayers.sort(
      (a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a),
    )
    loading.value = false
  },
  { immediate: true },
)
</script>
