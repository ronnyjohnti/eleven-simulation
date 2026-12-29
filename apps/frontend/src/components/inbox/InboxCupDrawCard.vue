<template>
  <div v-if="ties.length" class="flex flex-col gap-4">
    <section
      v-if="own"
      class="flex flex-col gap-4 p-5 rounded-xl bg-primary/5 border border-primary/30"
    >
      <h3 class="text-sm font-bold text-primary">{{ t('inbox.cupDraw.yourMatch') }}</h3>
      <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <template v-for="(club, index) in own.clubs" :key="club.id">
          <strong v-if="index === 1" class="font-data-mono text-lg text-on-surface-variant">x</strong>
          <RouterLink
            :to="{ name: 'club', params: { id: club.id } }"
            class="flex flex-col items-center gap-2 text-center text-on-surface hover:text-primary min-w-0"
          >
            <ClubCrest :club="clubsMap[club.id]" :club-id="club.id" :size="56" />
            <strong class="text-sm">{{ club.name }}</strong>
            <span class="text-xs text-on-surface-variant">
              {{ t(index === 0 ? 'dashboard.nextMatch.home' : 'dashboard.nextMatch.away') }}
            </span>
          </RouterLink>
        </template>
      </div>
    </section>

    <section class="flex flex-col gap-2">
      <h3 class="text-sm font-bold text-on-surface">
        {{ t('inbox.cupDraw.allMatches') }} ({{ ties.length }})
      </h3>
      <ul class="grid grid-cols-1 xl:grid-cols-2 gap-2">
        <li
          v-for="tie in ties"
          :key="tie.id"
          class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-2.5 rounded-lg border text-xs"
          :class="
            tie === own
              ? 'bg-primary/5 border-primary/30'
              : 'bg-surface-container border-outline-variant/15'
          "
        >
          <template v-for="(club, index) in tie.clubs" :key="club.id">
            <span v-if="index === 1" class="font-data-mono text-on-surface-variant">x</span>
            <RouterLink
              :to="{ name: 'club', params: { id: club.id } }"
              class="flex items-center gap-2 min-w-0 font-semibold text-on-surface hover:text-primary"
              :class="{ 'flex-row-reverse text-right': index === 1 }"
            >
              <ClubCrest :club="clubsMap[club.id]" :club-id="club.id" :size="22" />
              <span class="truncate">{{ club.name }}</span>
            </RouterLink>
          </template>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

/** The ties of a draw. Older saves only have them written in the text of the message. */
const props = defineProps<{ message: InboxMessage; clubsMap: Record<string, Club> }>()

const { t } = useI18n()

const ties = computed(() =>
  (props.message.cupTies ?? []).map(({ homeClubId, awayClubId }) => ({
    id: `${homeClubId}:${awayClubId}`,
    clubs: [homeClubId, awayClubId].map((id) => ({ id, name: props.clubsMap[id]?.name ?? id })),
  })),
)
const own = computed(() =>
  ties.value.find(({ clubs }) => clubs.some(({ id }) => id === props.message.clubId)),
)
</script>
