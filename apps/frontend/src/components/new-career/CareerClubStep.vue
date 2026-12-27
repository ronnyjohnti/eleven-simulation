<template>
  <div class="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-5 items-start">
    <div class="flex flex-col gap-3 min-w-0">
      <div class="relative">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]"
        >
          search
        </span>
        <input
          v-model="query"
          type="search"
          class="w-full bg-surface-container border border-outline-variant rounded-lg pl-9 pr-3 py-2 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
          :placeholder="t('newSave.searchClub')"
          :aria-label="t('newSave.searchClub')"
        />
      </div>
      <div
        class="flex lg:flex-col gap-1 overflow-x-auto"
        role="radiogroup"
        :aria-label="t('newSave.stepLeague')"
      >
        <button
          v-for="league in leagues"
          :key="league.id"
          type="button"
          role="radio"
          :data-league="league.id"
          :aria-checked="isListed(league.id)"
          class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-left whitespace-nowrap lg:whitespace-normal transition-colors cursor-pointer"
          :class="
            isListed(league.id)
              ? 'bg-primary/10 text-primary font-semibold'
              : 'text-on-surface-variant hover:bg-surface-container-high'
          "
          @click="showLeague(league.id)"
        >
          <CountryFlag :country="league.country" />
          {{ league.name }}
        </button>
      </div>
    </div>

    <div class="min-w-0">
      <p v-if="listed.length === 0" class="text-sm text-on-surface-variant">
        {{ t('newSave.noClubs') }}
      </p>
      <div
        class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3"
        role="radiogroup"
        :aria-label="t('newSave.stepClub')"
      >
        <button
          v-for="{ club, league } in listed"
          :key="club.id"
          type="button"
          role="radio"
          :data-club="club.id"
          :aria-checked="club.id === modelValue"
          class="flex flex-col items-center gap-2 p-3 rounded-xl border text-center transition-colors cursor-pointer"
          :class="
            club.id === modelValue
              ? 'border-primary bg-primary/10'
              : 'border-outline-variant/20 bg-surface-container-low hover:border-primary/60'
          "
          @click="$emit('update:modelValue', club.id)"
        >
          <ClubCrest
            :club-id="club.id"
            :initials="club.shortName"
            :primary="club.colors?.primary ?? ''"
            :secondary="club.colors?.secondary ?? ''"
            :size="44"
          />
          <span class="text-sm font-semibold text-on-surface break-words max-w-full">
            {{ club.name }}
          </span>
          <span class="text-xs text-on-surface-variant">
            {{ query ? league.name : t('newSave.reputation', { n: Math.round(club.reputation) }) }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import type { CareerClub } from '@/services/career-databases'
import { searchable } from '@/utils/careers'

const props = defineProps<{
  leagues: DatabaseLeagueDefinition[]
  clubs: CareerClub[]
  modelValue: string
}>()
defineEmits<{ 'update:modelValue': [clubId: string] }>()

const { t } = useI18n()

const query = ref('')
const leagueId = ref(
  props.clubs.find(({ club }) => club.id === props.modelValue)?.league.id ?? props.leagues[0]?.id,
)

/** A search looks in every league; otherwise the best known clubs of the league come first. */
const listed = computed(() => {
  const text = searchable(query.value.trim())
  return props.clubs
    .filter(({ club, league }) =>
      text ? searchable(`${club.name} ${club.shortName}`).includes(text) : isListed(league.id),
    )
    .sort((a, b) => b.club.reputation - a.club.reputation)
})

const isListed = (id: string) => !query.value.trim() && id === leagueId.value

function showLeague(id: string) {
  query.value = ''
  leagueId.value = id
}
</script>
