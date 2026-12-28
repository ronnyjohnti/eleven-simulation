<template>
  <EditorRow :name="player.name" @open="$emit('open')">
    <template #icon>
      <EditorImage type="face" :image-id="player.id" :name="player.name" :size="34" />
    </template>
    <PositionBadge :position="primaryPosition(player)" size="xs" />
    <CountryFlag :country="player.nationality" />
    <span>{{ t('clubView.age', { age: ageOn(player, startDate) }) }}</span>
    <span>• {{ formatMoney(toMonthlyWage(player.salary), currency) }}{{ t('player.monthly') }}</span>
    <span v-if="player.loan">• {{ t('patchEditor.players.situations.loaned') }}</span>
    <template #actions>
      <span
        class="w-9 text-center font-data-mono font-bold text-on-surface"
        :title="t('patchEditor.players.overall')"
      >
        {{ calculatePlayerOverall(player) }}
      </span>
      <div class="w-56 max-w-full">
        <ClubSelector
          :label="t('patchEditor.players.transferOf', { name: player.name })"
          :model-value="player.clubId"
          :placeholder="t('patchEditor.table.freeAgent')"
          :empty-label="t('patchEditor.table.freeAgent')"
          @update:model-value="transfer(player, $event || null)"
        />
      </div>
    </template>
  </EditorRow>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import CountryFlag from '@/components/app/CountryFlag.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { usePlayerMoney } from '@/composables/usePlayerMoney'
import { toMonthlyWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'
import { ageOn } from '@/utils/patchFilters'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'
import ClubSelector from './ClubSelector.vue'
import EditorImage from './EditorImage.vue'
import EditorRow from './EditorRow.vue'

const props = defineProps<{ player: Player }>()
defineEmits<{ open: [] }>()

const { t } = useI18n()
const { startDate } = usePatchEditorContext()
const { currency, transfer } = usePlayerMoney(() => props.player)
</script>
