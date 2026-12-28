<template>
  <AppModal
    :title="t('calendar.friendlies.arrange')"
    :subtitle="t('calendar.friendlies.hint')"
    @close="$emit('close')"
  >
    <p v-if="loading" class="py-6 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <template v-else>
      <ul v-if="scheduled.length > 0" class="flex flex-col gap-1.5">
        <li
          v-for="match in scheduled"
          :key="match.id"
          class="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-surface-container text-sm text-on-surface"
        >
          <ClubCrest :club-id="opponentId(match, ownId)" :size="22" />
          <span class="flex-1 min-w-0 truncate">
            {{ clubNames.get(opponentId(match, ownId)) }}
            <span class="text-xs text-on-surface-variant">
              {{ formatGameDate(match.date) }} •
              {{ t(isHomeClub(match, ownId) ? 'calendar.home' : 'calendar.away') }}
            </span>
          </span>
          <RowButton icon="event_busy" tone="danger" @click="cancel(match)">
            {{ t('calendar.friendlies.cancel') }}
          </RowButton>
        </li>
      </ul>

      <p v-if="blocked" class="text-sm text-on-surface-variant">{{ blocked }}</p>
      <template v-else>
        <label class="flex flex-col gap-1 text-xs text-on-surface-variant">
          {{ t('calendar.friendlies.week') }}
          <select
            v-model="week"
            class="px-2.5 py-2 rounded-lg bg-surface border border-outline-variant/30 text-[13px] text-on-surface"
          >
            <option v-for="item in weeks" :key="item" :value="item">
              {{ t('calendar.friendlies.weekOf', { date: formatGameDate(item) }) }}
            </option>
          </select>
        </label>
        <div class="flex flex-col gap-1 text-xs text-on-surface-variant">
          {{ t('calendar.friendlies.opponent') }}
          <SearchSelector
            v-model="rivalId"
            :label="t('calendar.friendlies.opponent')"
            :options="opponents"
            :placeholder="t('calendar.friendlies.choose')"
          >
            <template #icon="{ option }"><ClubCrest :club-id="option.id" :size="18" /></template>
          </SearchSelector>
          <span>{{ t('calendar.friendlies.opponentHint') }}</span>
        </div>
        <ChoiceButtons v-model="venue" :label="t('calendar.friendlies.venue')" :options="venues" />
      </template>
    </template>
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.close') }}</BaseButton>
      <BaseButton :disabled="!rival || Boolean(blocked) || saving" @click="arrange">
        {{ t('calendar.friendlies.confirm') }}
      </BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import {
  MAX_SCHEDULED_FRIENDLIES,
  createFriendly,
  freeWeeks,
  friendlyOpponents,
  isFriendly,
  leagueOfClub,
} from '@eleven/simulation-engine'
import AppModal from '@/components/app/AppModal.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import RowButton from '@/components/app/RowButton.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import ChoiceButtons from '@/components/settings/ChoiceButtons.vue'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { isHomeClub, opponentId } from '@/utils/fixtures'
import { formatGameDate } from '@/utils/gameText'

/** Enough for a lineup and some changes. */
const MIN_SQUAD = 16

defineEmits<{ close: [] }>()

const { t } = useI18n()
const calendarStore = useCalendarStore()
const saveStore = useSaveStore()

const loading = ref(true)
const saving = ref(false)
const clubs = ref<Club[]>([])
const competitions = ref<Competition[]>([])
const week = ref('')
const rivalId = ref('')
const venue = ref<'home' | 'away'>('home')

const ownId = computed(() => saveStore.currentSave?.playerClubId ?? '')
const matches = computed(() => calendarStore.upcomingMatches)
const clubNames = computed(() => new Map(clubs.value.map(({ id, name }) => [id, name])))
const scheduled = computed(() =>
  matches.value.filter(
    (match) =>
      isFriendly(match) &&
      match.status === 'scheduled' &&
      [match.homeClubId, match.awayClubId].includes(ownId.value),
  ),
)
const weeks = computed(() => freeWeeks(matches.value, ownId.value, calendarStore.currentDate))
const opponents = computed(() => {
  const own = saveStore.playerClub
  if (!own || !week.value) return []
  return friendlyOpponents(own, clubs.value, matches.value, week.value).sort((a, b) =>
    a.name.localeCompare(b.name),
  )
})
const rival = computed(() => opponents.value.find(({ id }) => id === rivalId.value))
const blocked = computed(() => {
  if (saveStore.currentSave?.manager?.dismissal) return t('errors.withoutClub')
  if (scheduled.value.length >= MAX_SCHEDULED_FRIENDLIES) {
    return t('calendar.friendlies.tooMany', { count: MAX_SCHEDULED_FRIENDLIES })
  }
  return weeks.value.length === 0 ? t('calendar.friendlies.noWeek') : ''
})
const venues = computed(() => [
  { id: 'home' as const, label: t('calendar.venues.home'), icon: 'stadium' },
  { id: 'away' as const, label: t('calendar.venues.away'), icon: 'flight_takeoff' },
])

watch(weeks, (options) => {
  if (!options.includes(week.value)) week.value = options[0] ?? ''
}, { immediate: true })

onMounted(async () => {
  const [allClubs, current, sizes] = await Promise.all([
    clubsRepo.getAll(),
    competitionsRepo.getCurrentSeason(),
    playersRepo.getSquadSizes(),
  ])
  clubs.value = allClubs.filter(({ id }) => (sizes.get(id) ?? 0) >= MIN_SQUAD)
  competitions.value = current
  loading.value = false
})

async function arrange() {
  const own = saveStore.playerClub
  if (!rival.value || !own || saving.value) return
  saving.value = true
  const isHome = venue.value === 'home'
  try {
    await calendarStore.scheduleFriendly(
      createFriendly({
        homeClubId: isHome ? own.id : rival.value.id,
        awayClubId: isHome ? rival.value.id : own.id,
        week: week.value,
        seasonId:
          leagueOfClub(own, competitions.value)?.seasonId ?? calendarStore.currentDate.slice(0, 4),
      }),
    )
    rivalId.value = ''
  } finally {
    saving.value = false
  }
}

const cancel = (match: Match) => calendarStore.cancelFriendly(match)
</script>
