<template>
  <SectionPanel :title="t('history.season.title', { year: snapshot.label ?? snapshot.year })" icon="emoji_events">
    <RouterLink
      :to="{ name: 'club', params: { id: snapshot.summary.championId } }"
      class="flex items-center gap-3 p-3 rounded-lg bg-surface-container hover:bg-surface-container-high"
    >
      <ClubCrest
        :club="clubs.get(snapshot.summary.championId)"
        :club-id="snapshot.summary.championId"
        :size="36"
      />
      <span class="flex flex-col">
        <span class="text-[11px] uppercase font-semibold text-on-surface-variant">
          {{ t('history.season.champion') }}
        </span>
        <strong class="text-on-surface">{{ clubName(snapshot.summary.championId) }}</strong>
      </span>
    </RouterLink>
    <ul class="flex flex-col">
      <li
        v-for="award in awards"
        :key="award.label"
        class="flex items-center justify-between gap-3 py-1.5 border-b border-outline-variant/10 last:border-b-0 text-sm"
      >
        <span class="text-on-surface-variant">{{ award.label }}</span>
        <PlayerCell :player="award.player" />
      </li>
    </ul>
    <p v-if="snapshot.summary.relegatedIds.length > 0" class="text-xs text-on-surface-variant">
      {{ t('history.relegated', { clubs: snapshot.summary.relegatedIds.map(clubName).join(', ') }) }}
    </p>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player, SeasonSnapshot } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'

const props = defineProps<{
  snapshot: SeasonSnapshot
  clubs: Map<string, Club>
  players: Map<string, Player>
}>()

const { t } = useI18n()

const clubName = (id: string) => props.clubs.get(id)?.name ?? id
const awards = computed(() => {
  const { mvpId, topScorerId, topAssistsId } = props.snapshot.summary
  return [
    { label: t('history.mvp'), id: mvpId },
    { label: t('calendar.topScorer'), id: topScorerId },
    { label: t('history.topAssists'), id: topAssistsId },
  ].flatMap(({ label, id }) => {
    const player = props.players.get(id ?? '')
    return player ? [{ label, player }] : []
  })
})
</script>
