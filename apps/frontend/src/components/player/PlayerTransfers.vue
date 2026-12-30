<template>
  <SectionPanel :title="t('player.transfers.title')" icon="swap_horiz">
    <p v-if="transfers.length === 0" class="text-center text-outline text-body-sm py-2">
      {{ t('player.transfers.empty') }}
    </p>
    <ul v-else class="flex flex-col divide-y divide-outline-variant/30">
      <li
        v-for="move in moves"
        :key="move.id"
        class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-body-sm"
      >
        <span class="w-24 shrink-0 font-data-mono text-on-surface-variant">{{ move.date }}</span>
        <div class="flex flex-1 flex-wrap items-center gap-x-2 gap-y-1 min-w-[220px]">
          <template v-for="(club, index) in move.clubs" :key="index">
            <span v-if="index > 0" class="material-symbols-outlined text-primary text-[16px]">
              arrow_forward
            </span>
            <span v-if="!club.id" class="text-outline">{{ t('player.transfers.noClub') }}</span>
            <RouterLink
              v-else
              :to="{ name: 'club', params: { id: club.id } }"
              class="flex items-center gap-2 font-semibold text-on-surface hover:text-primary"
            >
              <ClubCrest :club="clubsById.get(club.id)" :club-id="club.id" :size="20" />
              {{ clubsById.get(club.id)?.name ?? '—' }}
            </RouterLink>
          </template>
        </div>
        <span class="ml-auto text-right font-bold text-on-surface">{{ move.price }}</span>
      </li>
    </ul>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, TransferRecord } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatGameDate } from '@/utils/gameText'
import { newestTransfersFirst, transferPriceText } from '@/utils/transferRecords'

const props = defineProps<{ transfers: TransferRecord[]; clubs: Club[] }>()

const { t } = useI18n()
const clubsById = computed(() => new Map(props.clubs.map((club) => [club.id, club])))

const moves = computed(() =>
  newestTransfersFirst(props.transfers).map((record) => ({
    id: record.id,
    date: formatGameDate(record.date),
    clubs: [{ id: record.fromClubId }, { id: record.toClubId }],
    price: transferPriceText(record),
  })),
)
</script>
