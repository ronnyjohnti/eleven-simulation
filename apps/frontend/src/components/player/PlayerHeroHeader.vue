<template>
  <section
    class="flex flex-col gap-5 bg-surface-container-low border border-outline-variant/15 rounded-2xl shadow-sm p-5 lg:p-6"
  >
    <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
      <div class="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
        <div class="relative shrink-0 w-28 h-28">
          <PlayerPhoto :player-id="player.id" :name="player.name" :size="112" />
          <span
            v-if="player.shirtNumber != null"
            class="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-lg bg-primary text-on-primary font-data-mono text-sm font-bold shadow"
          >
            #{{ player.shirtNumber }}
          </span>
        </div>

        <div class="flex flex-col gap-3 min-w-0">
          <h1 class="font-headline-lg text-2xl lg:text-3xl font-bold text-on-surface leading-tight">
            {{ player.name }}
          </h1>
          <div class="flex flex-wrap items-center gap-2">
            <PositionBadge
              v-for="(position, index) in player.positions"
              :key="position.code"
              :position="position.code"
              :size="index === 0 ? 'sm' : 'xs'"
            />
          </div>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-on-surface">
            <RouterLink
              v-if="club"
              :to="{ name: 'club', params: { id: club.id } }"
              class="flex items-center gap-2 font-semibold hover:text-primary"
            >
              <ClubCrest :club="club" :club-id="club.id" :size="22" />
              {{ club.name }}
            </RouterLink>
            <span v-else class="font-semibold">
              {{ t(player.retired ? 'player.retired' : 'player.freeAgent') }}
            </span>
            <span class="flex items-center gap-2">
              <CountryFlag :country="player.nationality" size="small" />
              {{ countryName(player.nationality) }}
            </span>
            <span>{{ t('squad.kpi.ageYears', { age: player.age }) }}</span>
            <span>{{ footText }}</span>
          </div>
          <RouterLink
            v-if="owner"
            :to="{ name: 'club', params: { id: owner.id } }"
            class="flex items-center gap-2 self-start px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary text-xs font-semibold hover:bg-secondary/20"
          >
            <ClubCrest :club="owner" :club-id="owner.id" :size="16" />
            {{ t('finances.wages.loans.borrowedFrom', { club: owner.name }) }}
          </RouterLink>
        </div>
      </div>

      <div class="flex items-center gap-6 shrink-0">
        <div class="flex flex-col items-center gap-1.5">
          <strong
            class="grid place-items-center w-16 h-16 rounded-2xl font-data-mono text-3xl"
            :class="overallClass"
          >
            {{ overall }}
          </strong>
          <span class="text-xs text-on-surface-variant">{{ t('inbox.subject.overall') }}</span>
        </div>
        <PlayerGauge
          :label="t('squad.columns.fitness')"
          :value="Math.round(player.fitness ?? 100)"
        />
        <PlayerGauge :label="t('squad.columns.morale')" :value="Math.round(player.morale ?? 100)" />
      </div>
    </div>
    <PlayerAvailability :player="player" />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { useCountryName } from '@/composables/useCountryName'
import { calculatePlayerOverall } from '@/utils/playerPositions'
import PlayerAvailability from './PlayerAvailability.vue'
import PlayerGauge from './PlayerGauge.vue'

const props = defineProps<{
  player: Player
  club?: Club | null
  /** The club that lent him. */
  owner?: Club | null
}>()

const { t } = useI18n()
const countryName = useCountryName()

const FEET = { right: 'player.footRight', left: 'player.footLeft', both: 'player.footBoth' }
const footText = computed(() => t(FEET[props.player.dominantFoot] ?? FEET.right))

const overall = computed(() => Math.round(calculatePlayerOverall(props.player)))
const overallClass = computed(() => {
  if (overall.value >= 80) return 'bg-primary text-on-primary'
  if (overall.value >= 70) return 'bg-secondary text-on-secondary'
  return 'bg-surface-container-highest text-on-surface'
})
</script>
