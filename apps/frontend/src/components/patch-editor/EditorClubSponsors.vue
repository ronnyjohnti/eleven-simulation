<template>
  <div class="flex flex-col gap-6">
    <EditorBlock
      :title="t('patchEditor.sponsors.title')"
      :hint="t('patchEditor.sponsors.hint')"
    >
      <div
        v-for="(sponsor, index) in own.finances.sponsors"
        :key="index"
        class="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-surface-container-low"
      >
        <label class="field w-44">
          {{ t('patchEditor.sponsors.place') }}
          <select v-model="sponsor.type">
            <option v-for="type in PLACES" :key="type" :value="type">
              {{ t(`finances.sponsorDeals.types.${type}`) }}
            </option>
          </select>
        </label>
        <div class="field flex-1 min-w-48">
          {{ t('patchEditor.companies.company') }}
          <CompanySelector
            :model-value="sponsor.companyId"
            :label="t('patchEditor.companies.company')"
            :types="sponsor.type === 'kit' ? ['supplier'] : ['brand', 'supplier', 'investor']"
            @update:model-value="setCompany(sponsor, $event)"
          />
        </div>
        <EditorMoney
          v-model="sponsor.value"
          class="w-44"
          :label="t('patchEditor.sponsors.yearly')"
          :currency="currency"
        />
        <EditorDate
          v-model="sponsor.contractUntil"
          class="w-40"
          :label="t('patchEditor.sponsors.until')"
        />
        <RowButton
          icon="close"
          tone="danger"
          :aria-label="t('patchEditor.sponsors.remove')"
          @click="remove(index)"
        />
      </div>
      <div>
        <RowButton icon="add" @click="add">{{ t('patchEditor.sponsors.add') }}</RowButton>
      </div>
    </EditorBlock>

    <EditorBlock :title="t('patchEditor.sponsors.tv')" :hint="tvHint">
      <div v-if="isIndividual" class="fields">
        <div class="field">
          {{ t('patchEditor.companies.types.tv') }}
          <CompanySelector
            :model-value="club.finances.broadcast?.companyId"
            :label="t('patchEditor.companies.types.tv')"
            :types="['tv']"
            :empty-label="t('patchEditor.sponsors.noTv')"
            :placeholder="t('patchEditor.sponsors.noTv')"
            @update:model-value="setTv"
          />
        </div>
        <template v-if="own.finances.broadcast">
          <EditorMoney
            v-model="own.finances.broadcast.yearlyValue"
            :label="t('patchEditor.sponsors.yearly')"
            :currency="currency"
          />
          <EditorNumber
            :model-value="Math.round(own.finances.broadcast.positionShare * 100)"
            :label="t('patchEditor.broadcast.position')"
            :max="100"
            required
            @update:model-value="own.finances.broadcast.positionShare = ($event ?? 0) / 100"
          />
          <EditorDate
            v-model="own.finances.broadcast.contractUntil"
            :label="t('patchEditor.sponsors.until')"
          />
        </template>
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Sponsorship } from '@eleven/shared-types'
import { currencyOfCountry, fairSponsorValue } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { toEuros } from '@/utils/money'
import CompanySelector from './CompanySelector.vue'
import EditorBlock from './EditorBlock.vue'
import EditorDate from './EditorDate.vue'
import EditorMoney from './EditorMoney.vue'
import EditorNumber from './EditorNumber.vue'

const PLACES: Sponsorship['type'][] = [
  'master',
  'kit',
  'sleeve',
  'back',
  'regional',
  'naming_rights',
]
const DEAL_YEARS = 2

const props = defineProps<{ club: EditorClub }>()

const { t } = useI18n()
const { leagues, clubs, companies, startDate, touch } = usePatchEditorContext()

const own = computed(() => props.club)
const currency = computed(() => currencyOfCountry(props.club.countryCode))
const league = computed(() => leagues.value.find(({ id }) => id === props.club.competitionId))
/** In the other leagues the television signs with all the clubs together. */
const isIndividual = computed(() => league.value?.broadcast?.model === 'individual')
const tvHint = computed(() =>
  isIndividual.value
    ? t('patchEditor.sponsors.tvHint')
    : t('patchEditor.sponsors.tvByLeague', {
        league: league.value?.name ?? t('patchEditor.fields.noLeague'),
      }),
)

const contractEnd = () => `${new Date(startDate.value).getUTCFullYear() + DEAL_YEARS}-12-31`
const nameOf = (companyId: string) =>
  companies.value.find(({ id }) => id === companyId)?.name ?? ''

function add() {
  const { sponsors } = own.value.finances
  const type = PLACES.find((place) => !sponsors.some((item) => item.type === place)) ?? 'regional'
  sponsors.push({
    type,
    sponsorName: '',
    value: fairSponsorValue(props.club, type),
    contractUntil: contractEnd(),
  })
  touch()
}

function remove(index: number) {
  own.value.finances.sponsors.splice(index, 1)
  touch()
}

function setCompany(sponsor: Sponsorship, companyId: string) {
  sponsor.companyId = companyId
  sponsor.sponsorName = nameOf(companyId)
}

function setTv(companyId: string) {
  const { finances } = own.value
  const { broadcast, currency: leagueCurrency, country, id: leagueId } = league.value ?? {}
  if (!companyId || !broadcast || !leagueId) {
    delete finances.broadcast
    return
  }
  const rivals = clubs.value.filter(({ competitionId }) => competitionId === leagueId).length
  const total = toEuros(broadcast.total, leagueCurrency ?? currencyOfCountry(country))
  finances.broadcast = {
    yearlyValue: Math.round(total / Math.max(1, rivals)),
    positionShare: broadcast.position / 100,
    contractUntil: contractEnd(),
    ...finances.broadcast,
    leagueId,
    companyId,
    companyName: nameOf(companyId),
  }
}
</script>

<style scoped src="./editor-fields.css"></style>
