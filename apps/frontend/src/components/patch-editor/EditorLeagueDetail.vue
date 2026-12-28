<template>
  <div class="flex flex-col gap-5">
    <EditorDetailHeader
      :id="league.id"
      :name="league.name"
      :country="league.country"
      @back="$emit('back')"
      @duplicate="$emit('duplicate')"
      @remove="$emit('remove')"
    />
    <TabsNav v-model="tab" :tabs="tabs" />

    <div v-if="tab === 'general'" class="fields">
      <label class="field">
        {{ t('patchEditor.catalog.name') }}
        <input v-model="league.name" type="text" />
      </label>
      <label class="field">
        {{ t('patchEditor.leagues.type') }}
        <select value="league" @change="$emit('convert')">
          <option value="league">{{ t('patchEditor.fields.typeLeague') }}</option>
          <option value="cup">{{ t('patchEditor.fields.typeCup') }}</option>
        </select>
      </label>
      <EditorCountry v-model="league.country" />
      <EditorNumber
        v-model="tier"
        :label="t('patchEditor.leagues.tier')"
        :min="1"
        :max="10"
        required
      />
      <label class="field">
        {{ t('patchEditor.currency') }}
        <EditorCurrencySelect v-model="league.currency" :country="league.country" />
      </label>
      <EditorTitleType
        :model-value="league.titleType"
        automatic="national"
        @update:model-value="assignOptional(league, 'titleType', $event)"
      />
    </div>

    <ClubPicker
      v-else-if="tab === 'clubs'"
      :label="t('patchEditor.tabs.clubs')"
      :model-value="clubIds"
      without-guests
      :hint="t('patchEditor.leagues.clubsHint')"
      @update:model-value="setClubs"
    />

    <div v-else-if="tab === 'format'" class="flex flex-col gap-5">
      <EditorBlock :title="t('patchEditor.season.title')">
        <div class="fields">
          <label class="field">
            {{ t('patchEditor.leagues.format') }}
            <select :value="league.turns ?? ''" @change="setTurns">
              <option value="">{{ t('patchEditor.fields.turnsAuto') }}</option>
              <option value="1">{{ t('patchEditor.cups.oneTurn') }}</option>
              <option value="2">{{ t('patchEditor.cups.twoTurns') }}</option>
            </select>
          </label>
          <EditorSeasonFields v-model:season="league.season" kind="league" />
        </div>
      </EditorBlock>
      <EditorBlock :title="t('patchEditor.leagues.spots')">
        <div class="fields">
          <EditorNumber
            v-for="(max, key) in SPOTS"
            :key="key"
            :label="t(`patchEditor.leagues.${key}`)"
            :model-value="league[key]"
            :max="max"
            :placeholder="t('patchEditor.fields.turnsAuto')"
            @update:model-value="assignOptional(league, key, $event)"
          />
        </div>
      </EditorBlock>
    </div>

    <div v-else-if="tab === 'rules'" class="flex flex-col gap-5">
      <div class="fields">
        <EditorNumber
          :label="t('patchEditor.leagues.foreignPlayerLimit')"
          :model-value="league.foreignPlayerLimit"
          :placeholder="t('patchEditor.fields.noLimit')"
          :max="30"
          @update:model-value="assignOptional(league, 'foreignPlayerLimit', $event)"
        />
        <EditorNumber
          :label="t('patchEditor.leagues.maxRegisteredPlayers')"
          :model-value="league.maxRegisteredPlayers"
          :min="11"
          :max="99"
          placeholder="35"
          @update:model-value="assignOptional(league, 'maxRegisteredPlayers', $event)"
        />
        <label class="field">
          {{ t('patchEditor.leagues.squadNumberingRule') }}
          <select v-model="league.squadNumberingRule">
            <option value="free">{{ t('patchEditor.fields.numbersFree') }}</option>
            <option value="1_to_25">{{ t('patchEditor.fields.numbersTo25') }}</option>
            <option value="strict_starting_11">{{ t('patchEditor.fields.numbersFixed') }}</option>
          </select>
        </label>
      </div>
      <EditorTransferWindows
        :model-value="league.transferWindows"
        :season="league.season"
        @update:model-value="assignOptional(league, 'transferWindows', $event)"
      />
    </div>

    <div v-else class="flex flex-col gap-5">
      <EditorBlock :title="t('competitions.info.prizes')">
        <div class="fields">
          <EditorNumber
            v-for="prize in PRIZES"
            :key="prize"
            :label="`${t(`patchEditor.leagues.${prize}Prize`)} (${currency})`"
            :model-value="league.prizes?.[prize]"
            :step="50000"
            placeholder="0"
            @update:model-value="setPrize(prize, $event)"
          />
        </div>
      </EditorBlock>
      <EditorBlock :title="t('patchEditor.broadcast.title')">
        <div class="fields">
          <EditorBroadcastFields v-model="league.broadcast" :currency="currency" />
        </div>
      </EditorBlock>
      <EditorDeals
        :model-value="league.deals"
        :currency="currency"
        :roles="['title', 'partner']"
        @update:model-value="assignOptional(league, 'deals', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { currencyOfCountry } from '@eleven/simulation-engine'
import TabsNav from '@/components/app/TabsNav.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { leagueClubIds } from '@/utils/cupStatus'
import { currencySymbol } from '@/utils/money'
import { assignOptional } from '@/utils/optional'
import ClubPicker from './ClubPicker.vue'
import EditorBlock from './EditorBlock.vue'
import EditorBroadcastFields from './EditorBroadcastFields.vue'
import EditorCountry from './EditorCountry.vue'
import EditorCurrencySelect from './EditorCurrencySelect.vue'
import EditorDeals from './EditorDeals.vue'
import EditorDetailHeader from './EditorDetailHeader.vue'
import EditorNumber from './EditorNumber.vue'
import EditorSeasonFields from './EditorSeasonFields.vue'
import EditorTitleType from './EditorTitleType.vue'
import EditorTransferWindows from './EditorTransferWindows.vue'

const PRIZES = ['champion', 'runnerUp', 'participation'] as const
/** Places a league may give, with the most of each. */
const SPOTS = { relegationSpots: 8, promotionSpots: 8, continentalSpots: 16 } as const

const props = defineProps<{ league: DatabaseLeagueDefinition }>()
defineEmits<{ back: []; convert: []; duplicate: []; remove: [] }>()

const { t } = useI18n()
const { leagues, clubs } = usePatchEditorContext()

type Tab = 'general' | 'clubs' | 'format' | 'rules' | 'money'
const tab = ref<Tab>('general')
const tabs = computed(() => [
  { id: 'general' as const, label: t('patchEditor.tabs.general'), icon: 'info' },
  {
    id: 'clubs' as const,
    label: `${t('patchEditor.tabs.clubs')} (${clubIds.value.length})`,
    icon: 'shield',
  },
  { id: 'format' as const, label: t('patchEditor.detail.format'), icon: 'event' },
  { id: 'rules' as const, label: t('patchEditor.detail.rules'), icon: 'gavel' },
  { id: 'money' as const, label: t('patchEditor.detail.prizesAndTv'), icon: 'payments' },
])

// The league is part of the open patch, which the editor changes in place
const league = computed(() => props.league)
const clubIds = computed(() => leagueClubIds(leagues.value, clubs.value, props.league.id))
const currency = computed(() =>
  currencySymbol(props.league.currency ?? currencyOfCountry(props.league.country)),
)
const tier = computed({
  get: () => props.league.tier,
  set: (value) => (league.value.tier = value),
})

/** The club leaves the league where it was, since it can only play in one. */
function setClubs(ids: string[]) {
  const chosen = new Set(ids)
  for (const club of clubs.value) {
    if (chosen.has(club.id)) club.competitionId = props.league.id
    else if (club.competitionId === props.league.id) club.competitionId = ''
  }
}

function setTurns(event: Event) {
  const turns = Number((event.target as HTMLSelectElement).value)
  assignOptional(league.value, 'turns', turns === 1 || turns === 2 ? turns : undefined)
}

function setPrize(prize: (typeof PRIZES)[number], amount = 0) {
  league.value.prizes = { ...props.league.prizes, [prize]: amount }
}
</script>

<style scoped src="./editor-fields.css"></style>
