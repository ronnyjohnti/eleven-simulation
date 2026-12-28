<template>
  <div class="flex flex-col gap-6">
    <EditorDetailHeader
      :id="player.id"
      :name="player.name"
      once
      @back="$emit('back')"
      @remove="$emit('remove')"
    >
      <template #icon>
        <EditorImage type="face" :image-id="player.id" :name="player.name" :size="48" />
      </template>
    </EditorDetailHeader>

    <EditorBlock :title="t('patchEditor.players.personal')">
      <div class="fields">
        <label class="field">
          {{ t('patchEditor.players.name') }}
          <input v-model="own.name" type="text" />
        </label>
        <EditorId type="face" :id="player.id" @renamed="$emit('renamed', $event)" />
        <div class="field">
          {{ t('patchEditor.players.nationality') }}
          <CountrySelector
            :model-value="player.nationality"
            :label="t('patchEditor.players.nationality')"
            @update:model-value="own.nationality = $event ?? player.nationality"
          />
        </div>
        <EditorDate
          :model-value="player.birthDate"
          :label="`${t('patchEditor.players.birthDate')} ${t('patchEditor.table.ageShort', { age: ageOn(player, startDate) })}`"
          @update:model-value="setBirthDate"
        />
        <label class="field">
          {{ t('patchEditor.players.foot') }}
          <select v-model="own.dominantFoot">
            <option v-for="foot in FEET" :key="foot" :value="foot">
              {{ t(`patchEditor.players.feet.${foot}`) }}
            </option>
          </select>
        </label>
      </div>
    </EditorBlock>

    <EditorBlock
      :title="t('patchEditor.players.contract')"
      :hint="t('patchEditor.players.currencyHint', { currency: currencySymbol(currency) })"
    >
      <div class="fields">
        <div class="field">
          {{ t('patchEditor.players.club') }}
          <ClubSelector
            :label="t('patchEditor.players.club')"
            :model-value="player.clubId"
            :placeholder="t('patchEditor.table.freeAgent')"
            :empty-label="t('patchEditor.table.freeAgent')"
            @update:model-value="transfer(player, $event || null)"
          />
        </div>
        <EditorMoney
          v-model="monthlyWage"
          :label="t('patchEditor.players.monthlyWage')"
          :currency="currency"
        />
        <EditorMoney
          v-model="own.value"
          :label="t('patchEditor.players.value')"
          :currency="currency"
          :hint="formatMoney(player.value, currency)"
        />
        <EditorDate v-model="contractUntil" :label="t('patchEditor.players.contractUntil')" />
        <EditorNumber
          :model-value="player.shirtNumber"
          :label="t('patchEditor.players.shirtNumber')"
          :min="1"
          :max="99"
          placeholder="—"
          @update:model-value="assignOptional(own, 'shirtNumber', $event)"
        />
        <div class="field">
          {{ t('patchEditor.players.loanedFrom') }}
          <ClubSelector
            :label="t('patchEditor.players.loanedFrom')"
            :model-value="player.loan?.loanedFromClubId"
            :placeholder="t('patchEditor.fields.notLoaned')"
            :empty-label="t('patchEditor.fields.notLoaned')"
            :except="player.clubId ? [player.clubId] : []"
            :disabled="!player.clubId"
            @update:model-value="setLoan"
          />
        </div>
        <template v-if="own.loan">
          <EditorDate v-model="own.loan.loanUntil" :label="t('patchEditor.players.loanUntil')" />
          <EditorNumber
            :model-value="own.loan.wageSharePercentage ?? 100"
            :label="t('patchEditor.players.wageShare')"
            :max="100"
            required
            @update:model-value="own.loan.wageSharePercentage = $event ?? 100"
          />
        </template>
      </div>
    </EditorBlock>

    <EditorBlock
      :title="t('patchEditor.players.positions')"
      :hint="t('patchEditor.players.positionsHint')"
    >
      <div class="flex flex-wrap items-end gap-3">
        <div
          v-for="(position, index) in own.positions"
          :key="position.code"
          class="flex items-center gap-2 p-2 rounded-xl bg-surface-container-low"
        >
          <PositionBadge :position="position.code" />
          <input
            v-model.number="position.familiarity"
            type="number"
            min="1"
            max="100"
            class="!w-16"
            :aria-label="t('patchEditor.fields.familiarity', { value: position.familiarity })"
          />
          <button
            v-if="player.positions.length > 1"
            type="button"
            class="material-symbols-outlined text-[16px] text-on-surface-variant hover:text-error cursor-pointer"
            :aria-label="t('patchEditor.picker.remove', { club: position.code })"
            @click="removePosition(index)"
          >
            close
          </button>
        </div>
        <select class="!w-24" :aria-label="t('patchEditor.fields.addPosition')" @change="addPosition">
          <option value="">{{ t('patchEditor.fields.addPosition') }}</option>
          <option v-for="code in freePositions" :key="code" :value="code">{{ code }}</option>
        </select>
      </div>
    </EditorBlock>

    <EditorBlock
      :title="`${t('patchEditor.players.attributes')} (${t('patchEditor.players.overall')}: ${calculatePlayerOverall(player)})`"
    >
      <div class="fields">
        <EditorNumber
          v-for="key in ATTRIBUTES"
          :key="key"
          v-model="own.attributes[key]"
          :label="t(`tacticsView.attributes.${key}`)"
          :min="1"
          :max="100"
          required
        />
        <EditorNumber
          v-for="key in HIDDEN"
          :key="key"
          v-model="own.hidden[key]"
          :label="t(`patchEditor.players.hidden.${key}`)"
          :min="1"
          :max="100"
          required
        />
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player, PositionCode } from '@eleven/shared-types'
import CountrySelector from '@/components/app/CountrySelector.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { usePlayerMoney } from '@/composables/usePlayerMoney'
import { toMonthlyWage } from '@/utils/gameText'
import { currencySymbol, formatMoney } from '@/utils/money'
import { assignOptional } from '@/utils/optional'
import { ageOn } from '@/utils/patchFilters'
import { calculatePlayerOverall, POSITIONS } from '@/utils/playerPositions'
import ClubSelector from './ClubSelector.vue'
import EditorBlock from './EditorBlock.vue'
import EditorDate from './EditorDate.vue'
import EditorDetailHeader from './EditorDetailHeader.vue'
import EditorId from './EditorId.vue'
import EditorImage from './EditorImage.vue'
import EditorMoney from './EditorMoney.vue'
import EditorNumber from './EditorNumber.vue'

const FEET: Player['dominantFoot'][] = ['right', 'left', 'both']
const ATTRIBUTES = [
  'finishing',
  'passing',
  'defending',
  'speed',
  'physical',
  'technique',
  'reflexes',
] as const
const HIDDEN = ['potential', 'consistency', 'bigGamePerformance'] as const

const props = defineProps<{ player: Player }>()
defineEmits<{ back: []; remove: []; renamed: [id: string] }>()

const { t } = useI18n()
const { startDate, touch } = usePatchEditorContext()
const { currency, transfer } = usePlayerMoney(() => props.player)

// The player is part of the open patch, which the editor changes in place
const own = computed(() => props.player)
/** Not rounded by week, so that the month shows what was typed. */
const monthlyWage = computed({
  get: () => toMonthlyWage(props.player.salary),
  set: (monthly) => (own.value.salary = monthly / toMonthlyWage(1)),
})
const contractUntil = computed({
  get: (): string | undefined => props.player.contractUntil,
  set: (date) => (own.value.contractUntil = date ?? props.player.contractUntil),
})
const freePositions = computed(() =>
  POSITIONS.filter((code) => !props.player.positions.some((item) => item.code === code)),
)

function setBirthDate(date: string | undefined) {
  if (!date) return
  own.value.birthDate = date.slice(0, 10)
  own.value.age = ageOn(props.player, startDate.value)
}

function setLoan(clubId: string) {
  const year = new Date(startDate.value).getUTCFullYear()
  assignOptional(
    own.value,
    'loan',
    clubId
      ? {
          loanUntil: `${year}-12-31T00:00:00Z`,
          wageSharePercentage: 100,
          ...props.player.loan,
          loanedFromClubId: clubId,
        }
      : undefined,
  )
}

function addPosition(event: Event) {
  const select = event.target as HTMLSelectElement
  if (select.value) {
    own.value.positions.push({ code: select.value as PositionCode, familiarity: 80 })
  }
  select.value = ''
}

function removePosition(index: number) {
  own.value.positions.splice(index, 1)
  touch()
}
</script>

<style scoped src="./editor-fields.css"></style>
