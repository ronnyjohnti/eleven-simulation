<template>
  <article
    class="flex flex-col gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/15 min-w-0"
  >
    <RouterLink
      :to="{ name: 'player', params: { id: player.id } }"
      class="flex items-center gap-3 min-w-0 text-on-surface hover:text-primary"
    >
      <PlayerPhoto :player-id="player.id" :name="player.name" :size="52" />
      <span class="flex flex-col gap-1 min-w-0">
        <strong class="text-base truncate">{{ player.name }}</strong>
        <span class="flex items-center gap-1.5 text-xs text-on-surface-variant">
          <PositionBadge :position="primaryPosition(player)" size="xs" />
          <CountryFlag :country="player.nationality" />
          {{ t('squad.kpi.ageYears', { age: player.age }) }}
        </span>
      </span>
      <span class="ml-auto text-right">
        <strong class="block font-data-mono text-xl leading-none">
          {{ Math.round(calculatePlayerOverall(player)) }}
        </strong>
        <span class="text-[11px] text-on-surface-variant">{{ t('inbox.subject.overall') }}</span>
      </span>
    </RouterLink>

    <div class="grid grid-cols-2 gap-3 text-xs">
      <div v-for="meter in meters" :key="meter.label" class="flex flex-col gap-1">
        <span class="flex justify-between gap-2 text-on-surface-variant">
          {{ meter.label }}
          <strong class="font-data-mono text-on-surface">{{ meter.value }}%</strong>
        </span>
        <MeterBar :value="meter.value" :max="100" :level="levelOf(meter.value)" />
      </div>
    </div>

    <dl class="flex flex-col gap-1.5 text-xs">
      <div class="flex items-center justify-between gap-3">
        <dt class="text-on-surface-variant">{{ t('player.club') }}</dt>
        <dd class="min-w-0 font-semibold text-on-surface">
          <RouterLink
            v-if="club"
            :to="{ name: 'club', params: { id: club.id } }"
            class="flex items-center gap-1.5 hover:text-primary"
          >
            <ClubCrest :club="club" :club-id="club.id" :size="18" />
            <span class="truncate">{{ club.name }}</span>
          </RouterLink>
          <template v-else>{{ t(player.retired ? 'player.retired' : 'player.freeAgent') }}</template>
        </dd>
      </div>
      <div
        v-for="fact in facts"
        :key="fact.label"
        class="flex items-center justify-between gap-3"
      >
        <dt class="text-on-surface-variant">{{ fact.label }}</dt>
        <dd class="font-data-mono font-semibold text-on-surface text-right">{{ fact.value }}</dd>
      </div>
    </dl>

    <p v-if="player.injuryMatchesRemaining" class="flex items-center gap-1.5 text-xs text-error">
      <span class="material-symbols-outlined text-[16px]">healing</span>
      {{ t('squad.injuredForMatches', { count: player.injuryMatchesRemaining }) }}
    </p>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { formatMonthYear } from '@/utils/formatters'
import { formatPlayerWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

const props = defineProps<{ player: Player; club?: Club | undefined }>()

const { t, locale } = useI18n()

const meters = computed(() => [
  { label: t('squad.columns.fitness'), value: Math.round(props.player.fitness ?? 100) },
  { label: t('squad.columns.morale'), value: Math.round(props.player.morale ?? 70) },
])
const levelOf = (value: number) =>
  value >= 70 ? 'secure' : value >= 50 ? 'warning' : 'critical'

const facts = computed(() => {
  const { player } = props
  if (player.retired) return []
  return [
    { label: t('player.marketValue'), value: formatMoney(player.value) },
    ...(player.clubId
      ? [
          { label: t('player.monthlySalary'), value: formatPlayerWage(player) },
          {
            label: t('player.contractUntil'),
            value: formatMonthYear(player.contractUntil, locale.value),
          },
        ]
      : []),
  ]
})
</script>
