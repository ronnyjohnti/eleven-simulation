<template>
  <EditorLeagueDetail
    v-if="openLeague"
    :key="openLeague.id"
    :league="openLeague"
    @back="openId = null"
    @convert="leagueToCup(openLeague)"
    @duplicate="duplicate"
    @remove="removing = openLeague"
  />
  <EditorCupDetail
    v-else-if="openCup"
    :key="openCup.id"
    :cup="openCup"
    @back="openId = null"
    @convert="cupToLeague(openCup)"
    @duplicate="duplicate"
    @remove="removing = openCup"
  />
  <CompetitionCatalog
    v-else
    v-model:filters="filters"
    :items="items"
    @open="openId = $event"
    @create="isCreating = true"
  />

  <NewCompetitionDialog v-if="isCreating" @close="isCreating = false" @create="create" />
  <ConfirmDialog
    v-if="removing"
    :title="t('patchEditor.catalog.remove')"
    :message="t('patchEditor.catalog.removeQuestion', { name: removing.name })"
    :confirm-label="t('patchEditor.catalog.remove')"
    @cancel="removing = null"
    @confirm="remove(removing.id)"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition } from '@eleven/shared-types'
import type { DatabaseDefinition, DatabaseLeagueDefinition } from '@eleven/database-schema'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { competitionCatalog, noFilters } from '@/utils/competitionCatalog'
import { leagueClubIds } from '@/utils/cupStatus'
import { cupTemplatePhases, phasesForClubs } from '@/utils/cupTemplates'
import { regionalGuests } from '@/utils/regionalCups'
import CompetitionCatalog from './CompetitionCatalog.vue'
import EditorCupDetail from './EditorCupDetail.vue'
import EditorLeagueDetail from './EditorLeagueDetail.vue'
import NewCompetitionDialog, { type NewCompetition } from './NewCompetitionDialog.vue'

/** Days after the league round, so that a club in two cups does not play both on the same day. */
const CUP_DAYS = [3, 4, 5]

const database = defineModel<DatabaseDefinition>('database', { required: true })

const { t } = useI18n()
const { leagues, cups, clubs } = usePatchEditorContext()

const filters = ref(noFilters())
const openId = ref<string | null>(null)
const isCreating = ref(false)
const removing = ref<{ id: string; name: string } | null>(null)

const items = computed(() => competitionCatalog(leagues.value, cups.value, clubs.value))
const openLeague = computed(() => leagues.value.find(({ id }) => id === openId.value))
const openCup = computed(() => cups.value.find(({ id }) => id === openId.value))

const nextTier = (country: string) =>
  Math.max(0, ...leagues.value.filter((item) => item.country === country).map(({ tier }) => tier)) + 1

function freeCupDay(): number {
  const used = new Set(cups.value.map((cup) => cup.daysAfterLeague ?? CUP_DAYS[0]))
  return CUP_DAYS.find((days) => !used.has(days)) ?? CUP_DAYS[0]!
}

function create({ name, country, template, states, clubs: size }: NewCompetition) {
  const id = `${template === 'league' ? 'comp' : 'cup'}-${Date.now()}`
  if (template === 'league') {
    database.value.leagues.push({
      id,
      name,
      country,
      tier: nextTier(country),
      relegationSpots: 4,
      promotionSpots: 4,
      continentalSpots: 6,
      foreignPlayerLimit: 9,
      maxRegisteredPlayers: 35,
      squadNumberingRule: 'free',
      prizes: { champion: 10_000_000 },
      clubIds: [],
    })
  } else {
    database.value.cups = [
      ...cups.value,
      {
        id,
        name,
        country,
        foreignPlayerLimit: null,
        discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
        daysAfterLeague: freeCupDay(),
        phases: cupTemplatePhases(template, size),
        ...(states.length > 0
          ? { states, guestClubs: regionalGuests(cups.value, clubs.value, country, states) }
          : { guestClubs: [] }),
      },
    ]
  }
  isCreating.value = false
  openId.value = id
}

/** Another competition with the same rules. A club plays one league, so the copy starts empty. */
function duplicate() {
  const id = `${openId.value}-${Date.now()}`
  const source = openLeague.value ?? openCup.value
  if (!source) return
  const name = t('patchEditor.catalog.copyOf', { name: source.name })
  const copy = { ...(JSON.parse(JSON.stringify(source)) as typeof source), id, name }
  if ('phases' in copy) database.value.cups = [...cups.value, copy]
  else database.value.leagues.push({ ...copy, tier: nextTier(copy.country), clubIds: [] })
  openId.value = id
}

function remove(id: string) {
  database.value.leagues = leagues.value.filter((league) => league.id !== id)
  database.value.cups = cups.value.filter((cup) => cup.id !== id)
  removing.value = null
  openId.value = null
}

/** The same competition, with its clubs, as a cup. */
function leagueToCup(league: DatabaseLeagueDefinition) {
  const { id, name, country, foreignPlayerLimit, prizes = {}, currency } = league
  const { champion = 0, runnerUp = 0 } = prizes
  const cup: CupDefinition = {
    id,
    name,
    country,
    foreignPlayerLimit: foreignPlayerLimit ?? null,
    prizes: { champion, runnerUp },
    ...(currency ? { currency } : {}),
    phases: phasesForClubs(leagueClubIds(leagues.value, clubs.value, id)),
    guestClubs: [],
  }
  database.value.cups = [...cups.value, cup]
  database.value.leagues = leagues.value.filter((item) => item !== league)
}

/** The same competition as a league, below the others of its country. */
function cupToLeague(cup: CupDefinition) {
  const { id, name, country, foreignPlayerLimit, prizes, currency } = cup
  database.value.leagues = [
    ...leagues.value,
    {
      id,
      name,
      country,
      tier: nextTier(country),
      ...(typeof foreignPlayerLimit === 'number' ? { foreignPlayerLimit } : {}),
      ...(prizes ? { prizes } : {}),
      ...(currency ? { currency } : {}),
      clubIds: [],
    },
  ]
  database.value.cups = cups.value.filter((item) => item !== cup)
}
</script>
