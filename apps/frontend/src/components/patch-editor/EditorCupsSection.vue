<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-bold text-on-surface">{{ t('patchEditor.cups.title') }}</h2>
      <div class="flex items-center gap-2">
        <select v-model="template" class="template-select" :aria-label="t('patchEditor.cups.template')">
          <option v-for="option in CUP_TEMPLATES" :key="option" :value="option">
            {{ t(`patchEditor.cups.templates.${option}`) }}
          </option>
        </select>
        <BaseButton variant="primary" radius="control" @click="addCup">
          + {{ t('patchEditor.cups.add') }}
        </BaseButton>
      </div>
    </div>
    <p v-if="!cups?.length" class="text-sm text-on-surface-variant">
      {{ t('patchEditor.cups.empty') }}
    </p>

    <SectionPanel v-for="(cup, index) in cups" :key="cup.id" :title="cup.name" icon="emoji_events">
      <div class="flex flex-col gap-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label class="field">
            {{ t('patchEditor.leagues.type') }}
            <select value="cup" @change="$emit('to-league', cup.id)">
              <option value="cup">{{ t('patchEditor.fields.typeCup') }}</option>
              <option value="league">{{ t('patchEditor.fields.typeLeague') }}</option>
            </select>
          </label>
          <label class="field">
            {{ t('patchEditor.cups.name') }}
            <input v-model="cup.name" type="text" />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.country') }}
            <input
              v-model="cup.country"
              type="text"
              maxlength="3"
              :placeholder="t('patchEditor.cups.anyCountry')"
            />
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
          <label class="field">
            {{ t('patchEditor.currency') }}
            <EditorCurrencySelect v-model="cup.currency" :country="cup.country" />
          </label>
          <label v-for="prize in TITLE_PRIZES" :key="prize" class="field">
            {{ t(`patchEditor.cups.${prize}Prize`, { currency: symbolOf(cup) }) }}
            <input
              :value="cup.prizes?.[prize] ?? ''"
              type="number"
              min="0"
              step="100000"
              @change="cup.prizes = { ...cup.prizes, [prize]: numberOf($event) ?? 0 }"
            />
          </label>
          <label class="field">
            {{ t('patchEditor.cups.matchDay') }}
            <select
              :value="cup.daysAfterLeague ?? CUP_DAYS[0]"
              @change="cup.daysAfterLeague = numberOf($event)!"
            >
              <option v-for="days in CUP_DAYS" :key="days" :value="days">
                {{ t('patchEditor.cups.daysAfter', { days }) }}
              </option>
            </select>
          </label>
          <EditorSeasonFields v-model:season="cup.season" kind="cup" />
          <label class="field">
            {{ t('patchEditor.cups.championPhase') }}
            <select
              :value="cup.championPhase ?? ''"
              :title="t('patchEditor.cups.championPhaseHint')"
              @change="setChampionPhase(cup, numberOf($event))"
            >
              <option value="">{{ t('patchEditor.cups.noChampionPhase') }}</option>
              <option v-for="(_, phase) in cup.phases" :key="phase" :value="phase + 1">
                {{ t('patchEditor.cups.inPhase', { phase: phase + 1 }) }}
              </option>
            </select>
          </label>
          <label class="field sm:col-span-2">
            {{ t('patchEditor.cups.notInCups') }}
            <input
              :value="cup.notInCups?.join(', ')"
              type="text"
              @change="setNotInCups(cup, $event)"
            />
          </label>
        </div>

        <p
          class="text-sm font-medium"
          :class="statuses[index]?.isReady ? 'text-primary' : 'text-error'"
          role="status"
        >
          {{ t(`patchEditor.cups.${statuses[index]?.key}`, statuses[index]?.params ?? {}) }}
        </p>

        <EditorCupPhases
          v-model:phases="cup.phases"
          :leagues="leagues"
          :cups="cups ?? []"
          :league-size="leagueSize"
        />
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
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, CupDefinition } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { currencyOfCountry } from '@eleven/simulation-engine'
import { currencySymbol } from '@/utils/money'
import BaseButton from '@/components/base/BaseButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { cupStatus, leagueClubIds } from '@/utils/cupStatus'
import { CUP_TEMPLATES, cupTemplatePhases, type CupTemplate } from '@/utils/cupTemplates'
import EditorCupGuests from './EditorCupGuests.vue'
import EditorCupPhases from './EditorCupPhases.vue'
import EditorCurrencySelect from './EditorCurrencySelect.vue'
import EditorSeasonFields from './EditorSeasonFields.vue'

const props = defineProps<{ leagues: DatabaseLeagueDefinition[]; clubs: Club[] }>()
defineEmits<{ 'to-league': [cupId: string] }>()
const cups = defineModel<CupDefinition[] | undefined>('cups', { required: true })

const { t } = useI18n()

const TITLE_PRIZES = ['champion', 'runnerUp'] as const
/** Days after the league round, so that a club in two cups does not play both on the same day. */
const CUP_DAYS = [3, 4, 5]

const template = ref<CupTemplate>('knockout')
const leagueSize = (id: string) => leagueClubIds(props.leagues, props.clubs, id).length
const statuses = computed(() =>
  (cups.value ?? []).map((cup) => cupStatus(cup, props.leagues, props.clubs)),
)

function addCup() {
  const usedDays = new Set(cups.value?.map((cup) => cup.daysAfterLeague ?? CUP_DAYS[0]))
  cups.value = [
    ...(cups.value ?? []),
    {
      id: `cup-${Date.now()}`,
      name: t('patchEditor.cups.newCup'),
      country: props.leagues[0]?.country ?? 'BRA',
      foreignPlayerLimit: null,
      discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
      daysAfterLeague: CUP_DAYS.find((days) => !usedDays.has(days)) ?? CUP_DAYS[0]!,
      phases: cupTemplatePhases(template.value),
      guestClubs: [],
    },
  ]
}

function numberOf(event: Event): number | null {
  const { value } = event.target as HTMLInputElement | HTMLSelectElement
  return value === '' || Number.isNaN(Number(value)) ? null : Number(value)
}

const symbolOf = ({ currency, country }: CupDefinition) =>
  currencySymbol(currency ?? currencyOfCountry(country))

function setChampionPhase(cup: CupDefinition, phase: number | null) {
  if (phase) cup.championPhase = phase
  else delete cup.championPhase
}

function setYellowCards(cup: CupDefinition, yellowCards: number | null) {
  if (!yellowCards) return
  cup.discipline = {
    ...cup.discipline,
    yellowCardBans: [{ yellowCards, matches: 1 }],
    repeatEvery: yellowCards,
  }
}

function setNotInCups(cup: CupDefinition, event: Event) {
  cup.notInCups = (event.target as HTMLInputElement).value
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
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
</script>

<style scoped src="./cup-fields.css"></style>
<style scoped>
.template-select {
  width: auto;
}
</style>
