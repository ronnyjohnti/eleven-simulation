<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h2 class="font-bold text-on-surface">{{ t('patchEditor.cups.title') }}</h2>
      <BaseButton variant="primary" radius="control" @click="addCup">
        + {{ t('patchEditor.cups.add') }}
      </BaseButton>
    </div>
    <p v-if="!cups?.length" class="text-sm text-on-surface-variant">
      {{ t('patchEditor.cups.empty') }}
    </p>

    <SectionPanel v-for="(cup, index) in cups" :key="cup.id" :title="cup.name" icon="emoji_events">
      <div class="flex flex-col gap-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label class="field">
            {{ t('patchEditor.cups.name') }}
            <input v-model="cup.name" type="text" />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.country') }}
            <input v-model="cup.country" type="text" maxlength="3" />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.foreignPlayerLimit') }}
            <input
              :value="cup.foreignPlayerLimit ?? ''"
              type="number"
              min="0"
              :placeholder="t('patchEditor.fields.noLimit')"
              @change="cup.foreignPlayerLimit = numberOf($event)"
            />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.yellowCards') }}
            <input
              :value="cup.discipline?.yellowCardBans[0]?.yellowCards ?? ''"
              type="number"
              min="1"
              @change="setYellowCards(cup, numberOf($event))"
            />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.clearYellows') }}
            <input
              :value="[cup.discipline?.clearYellowsAfterRound ?? []].flat().join(', ')"
              type="text"
              :placeholder="t('patchEditor.cups.clearYellowsHint')"
              @change="setClearedYellows(cup, $event)"
            />
          </label>
        </div>

        <p
          class="text-sm font-medium"
          :class="statusOf(cup).isReady ? 'text-primary' : 'text-error'"
          role="status"
        >
          {{ statusOf(cup).text }}
        </p>

        <EditorCupPhases v-model:phases="cup.phases" :leagues="leagues" :league-size="leagueSize" />
        <EditorCupGuests v-model:guests="cup.guestClubs" />

        <div class="text-right">
          <BaseButton variant="ghost" radius="control" @click="cups?.splice(index, 1)">
            {{ t('patchEditor.cups.remove') }}
          </BaseButton>
        </div>
      </div>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Club, CupDefinition } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import {
  clubsOutsideLeagues,
  cupLeagueIds,
  cupPhaseSizes,
  findCupFormatProblem,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import EditorCupGuests from './EditorCupGuests.vue'
import EditorCupPhases from './EditorCupPhases.vue'

const props = defineProps<{ leagues: DatabaseLeagueDefinition[]; clubs: Club[] }>()
const cups = defineModel<CupDefinition[] | undefined>('cups', { required: true })

const { t } = useI18n()

const leagueOf = (club: Club) => (club as Club & { competitionId?: string }).competitionId
const leagueSize = (id: string) => props.clubs.filter((club) => leagueOf(club) === id).length

function addCup() {
  cups.value = [
    ...(cups.value ?? []),
    {
      id: `cup-${Date.now()}`,
      name: t('patchEditor.cups.newCup'),
      country: props.leagues[0]?.country ?? 'BRA',
      foreignPlayerLimit: null,
      discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
      phases: [
        { weeks: [4, 5], entries: [{ from: 'ranking', clubs: 8 }] },
        { weeks: [12, 13] },
        { weeks: [20] },
      ],
      guestClubs: [],
    },
  ]
}

function numberOf(event: Event): number | null {
  const { value, valueAsNumber } = event.target as HTMLInputElement
  return value === '' || Number.isNaN(valueAsNumber) ? null : valueAsNumber
}

function setYellowCards(cup: CupDefinition, yellowCards: number | null) {
  if (!yellowCards) return
  cup.discipline = {
    ...cup.discipline,
    yellowCardBans: [{ yellowCards, matches: 1 }],
    repeatEvery: yellowCards,
  }
}

function setClearedYellows(cup: CupDefinition, event: Event) {
  const rounds = (event.target as HTMLInputElement).value
    .split(',')
    .map((item) => Number.parseInt(item, 10))
    .filter((round) => round > 0)
  cup.discipline = {
    yellowCardBans: [{ yellowCards: 3, matches: 1 }],
    repeatEvery: 3,
    ...cup.discipline,
    clearYellowsAfterRound: rounds,
  }
}

function statusOf({ phases, country, guestClubs = [] }: CupDefinition) {
  const sizes = cupPhaseSizes(phases, leagueSize)
  const found = findCupFormatProblem(phases, leagueSize)
  if (found) {
    const { problem, phase } = found
    const params = { phase, clubs: sizes[phase - 1] ?? 0 }
    return { isReady: false, text: t(`patchEditor.cups.problems.${problem}`, params) }
  }
  const entering = new Set(cupLeagueIds(phases))
  const inDatabase = new Set(props.clubs.map(({ id }) => id))
  const available =
    props.clubs.filter((club) => club.countryCode === country && !entering.has(leagueOf(club) ?? ''))
      .length + guestClubs.filter(({ id }) => !inDatabase.has(id)).length
  const count = clubsOutsideLeagues(phases) - available
  if (count > 0) {
    return { isReady: false, text: t('patchEditor.cups.problems.missingClubs', { count }) }
  }
  const clubs = [...entering].reduce((sum, id) => sum + leagueSize(id), clubsOutsideLeagues(phases))
  return { isReady: true, text: t('patchEditor.cups.ready', { clubs, phases: phases.length }) }
}
</script>

<style scoped src="./cup-fields.css"></style>
