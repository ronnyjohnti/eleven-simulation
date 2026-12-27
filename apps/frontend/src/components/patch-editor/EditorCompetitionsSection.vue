<template>
  <div class="flex flex-col gap-8">
    <EditorLeaguesSection v-model:leagues="database.leagues" @to-cup="leagueToCup" />
    <EditorCupsSection
      v-model:cups="database.cups"
      :leagues="database.leagues"
      :clubs="clubs"
      @to-league="cupToLeague"
    />
  </div>
</template>

<script setup lang="ts">
import type { Club } from '@eleven/shared-types'
import type { DatabaseDefinition } from '@eleven/database-schema'
import { leagueClubIds } from '@/utils/cupStatus'
import { phasesForClubs } from '@/utils/cupTemplates'
import EditorCupsSection from './EditorCupsSection.vue'
import EditorLeaguesSection from './EditorLeaguesSection.vue'

const props = defineProps<{ clubs: Club[] }>()
const database = defineModel<DatabaseDefinition>('database', { required: true })

/** The same competition, with its clubs, as a cup. */
function leagueToCup(leagueId: string) {
  const { leagues, cups = [] } = database.value
  const league = leagues.find(({ id }) => id === leagueId)
  if (!league) return
  const { id, name, country, foreignPlayerLimit, prizes = {}, currency } = league
  const { champion = 0, runnerUp = 0 } = prizes
  database.value.cups = [
    ...cups,
    {
      id,
      name,
      country,
      foreignPlayerLimit: foreignPlayerLimit ?? null,
      prizes: { champion, runnerUp },
      ...(currency ? { currency } : {}),
      phases: phasesForClubs(leagueClubIds(leagues, props.clubs, id)),
      guestClubs: [],
    },
  ]
  database.value.leagues = leagues.filter((item) => item !== league)
}

/** The same competition as a league, below the others of its country. */
function cupToLeague(cupId: string) {
  const { leagues, cups = [] } = database.value
  const cup = cups.find(({ id }) => id === cupId)
  if (!cup) return
  const { id, name, country, foreignPlayerLimit, prizes, currency } = cup
  database.value.leagues = [
    ...leagues,
    {
      id,
      name,
      country,
      tier: leagues.filter((league) => league.country === country).length + 1,
      ...(typeof foreignPlayerLimit === 'number' ? { foreignPlayerLimit } : {}),
      ...(prizes ? { prizes } : {}),
      ...(currency ? { currency } : {}),
      clubIds: [],
    },
  ]
  database.value.cups = cups.filter((item) => item !== cup)
}
</script>
