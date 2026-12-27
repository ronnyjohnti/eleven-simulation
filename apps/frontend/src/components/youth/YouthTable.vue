<template>
  <BaseTable
    :title="t('youth.table.title')"
    icon="school"
    :count="`${rows.length}/${MAX_YOUTH_PLAYERS}`"
    :empty="rows.length === 0"
    :empty-message="t('youth.empty')"
    empty-icon="school"
  >
    <thead>
      <tr>
        <th>{{ t('youth.table.player') }}</th>
        <th class="text-right">{{ t('youth.table.age') }}</th>
        <th class="text-right">{{ t('youth.table.ability') }}</th>
        <th class="text-right">{{ t('youth.table.potential') }}</th>
        <th>{{ t('youth.table.inSquad') }}</th>
        <th />
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.player.id">
        <td><PlayerCell :player="row.player" :linked="false" /></td>
        <td class="text-right">
          <span class="font-data-mono">{{ row.player.age }}</span>
          <span v-if="row.isLastYear" class="block text-[11px] text-error font-semibold">
            {{ t('youth.table.lastYear') }}
          </span>
        </td>
        <td class="text-right font-data-mono">{{ row.ability }}</td>
        <td class="text-right font-data-mono font-semibold whitespace-nowrap">
          {{ row.potential[0] }}–{{ row.potential[1] }}
        </td>
        <td class="text-xs whitespace-nowrap">
          {{ t('youth.table.rank', { rank: row.rank, total: row.total }) }}
        </td>
        <td>
          <div class="flex justify-end gap-1.5">
            <RowButton icon="visibility" @click="$emit('open', row.player)">
              {{ t('youth.actions.details') }}
            </RowButton>
            <RowButton icon="upgrade" tone="primary" @click="$emit('promote', row.player)">
              {{ t('youth.actions.promote') }}
            </RowButton>
            <RowButton icon="logout" tone="danger" @click="$emit('release', row.player)">
              {{ t('youth.actions.release') }}
            </RowButton>
          </div>
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { LAST_ACADEMY_AGE, MAX_YOUTH_PLAYERS, calculateAbility } from '@eleven/simulation-engine'
import BaseTable from '@/components/base/BaseTable.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import RowButton from '@/components/app/RowButton.vue'
import { primaryPosition } from '@/utils/playerPositions'

const props = defineProps<{
  players: Player[]
  squad: Player[]
  potentials: Map<string, [number, number]>
}>()
defineEmits<{ open: [player: Player]; promote: [player: Player]; release: [player: Player] }>()

const { t } = useI18n()

const rows = computed(() =>
  props.players
    .map((player) => {
      const position = primaryPosition(player)
      const ability = calculateAbility(player)
      const rivals = props.squad.filter((other) => primaryPosition(other) === position)
      return {
        player,
        ability: Math.round(ability),
        potential: props.potentials.get(player.id) ?? [0, 0],
        isLastYear: player.age >= LAST_ACADEMY_AGE,
        rank: rivals.filter((other) => calculateAbility(other) > ability).length + 1,
        total: rivals.length + 1,
      }
    })
    .sort((a, b) => b.potential[0] + b.potential[1] - a.potential[0] - a.potential[1]),
)
</script>
