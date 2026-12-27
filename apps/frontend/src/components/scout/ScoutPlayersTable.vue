<template>
  <BaseTable
    :title="title"
    :icon="icon"
    :count="players.length"
    :empty="players.length === 0"
    :empty-message="emptyMessage"
  >
    <thead>
      <tr>
        <th>{{ t('scout.columns.player') }}</th>
        <th class="text-right">{{ t('scout.columns.age') }}</th>
        <th>{{ t('scout.columns.club') }}</th>
        <th class="text-right">{{ t('scout.columns.value') }}</th>
        <th class="text-right">{{ t('scout.columns.wage') }}</th>
        <th />
      </tr>
    </thead>
    <tbody>
      <tr v-for="player in visible" :key="player.id">
        <td><PlayerCell :player="player" /></td>
        <td class="text-right font-data-mono">{{ player.age }}</td>
        <td>
          <RouterLink
            v-if="player.clubId && clubs.has(player.clubId)"
            :to="{ name: 'club', params: { id: player.clubId } }"
            class="flex items-center gap-2 text-xs hover:text-primary"
          >
            <ClubCrest :club="clubs.get(player.clubId)" :club-id="player.clubId" :size="20" />
            {{ clubs.get(player.clubId)?.shortName }}
          </RouterLink>
          <span v-else class="text-xs text-on-surface-variant">{{ t('scout.noClub') }}</span>
        </td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ formatCurrencyBRL(player.value) }}
        </td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ formatMonthlyWage(player.salary) }}
        </td>
        <td class="text-right">
          <span
            v-if="reported.has(player.id)"
            class="inline-flex items-center gap-1 text-xs text-primary font-semibold"
          >
            <span class="material-symbols-outlined text-[16px]">check_circle</span>
            {{ t('scout.observed') }}
          </span>
          <RowButton
            v-else
            icon="person_search"
            tone="primary"
            :disabled="busy"
            @click="$emit('observe', player)"
          >
            {{ t('scout.actions.observe') }}
          </RowButton>
        </td>
      </tr>
    </tbody>
  </BaseTable>
  <BaseButton
    v-if="players.length > visible.length"
    variant="ghost"
    class="self-center"
    @click="shown += PAGE"
  >
    {{ t('scout.showMore', { count: players.length - visible.length }) }}
  </BaseButton>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import BaseButton from '@/components/base/BaseButton.vue'
import BaseTable from '@/components/base/BaseTable.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import RowButton from '@/components/app/RowButton.vue'
import { formatCurrencyBRL } from '@/utils/formatters'
import { formatMonthlyWage } from '@/utils/gameText'

const PAGE = 25

const props = defineProps<{
  title: string
  icon: string
  players: Player[]
  clubs: Map<string, Club>
  reported: Set<string>
  busy: boolean
  emptyMessage: string
}>()
defineEmits<{ observe: [player: Player] }>()

const { t } = useI18n()

const shown = ref(PAGE)
const visible = computed(() => props.players.slice(0, shown.value))
watch(
  () => props.players,
  () => (shown.value = PAGE),
)
</script>
