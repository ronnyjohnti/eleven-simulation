<template>
  <div v-if="players.length || others.length" class="flex flex-col gap-3">
    <div v-if="players.length" class="grid gap-3" :class="{ 'sm:grid-cols-2': players.length > 1 }">
      <InboxPlayerSubject
        v-for="player in players"
        :key="player.id"
        :player="player"
        :club="clubsMap[player.clubId ?? '']"
      />
    </div>
    <div v-if="others.length" class="grid sm:grid-cols-2 gap-3">
      <RouterLink
        v-for="item in others"
        :key="item.id"
        :to="entityRoute(item)"
        class="flex items-center gap-3 p-3 rounded-xl bg-surface-container border border-outline-variant/15 text-on-surface hover:text-primary min-w-0"
      >
        <ClubCrest
          v-if="item.entity === 'club'"
          :club="clubsMap[item.id]"
          :club-id="item.id"
          :size="36"
        />
        <span
          v-else
          class="grid place-items-center w-9 h-9 rounded-lg bg-tertiary-container/15 text-tertiary-container shrink-0"
        >
          <span class="material-symbols-outlined text-[20px]">emoji_events</span>
        </span>
        <span class="flex flex-col min-w-0">
          <strong class="text-sm truncate">{{ clubsMap[item.id]?.name ?? item.name }}</strong>
          <span class="flex items-center gap-1.5 text-xs text-on-surface-variant">
            {{ detailOf(item) }}
          </span>
        </span>
        <span class="material-symbols-outlined text-[18px] text-outline ml-auto">chevron_right</span>
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, LocalizedEntity, Player } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { useCountryName } from '@/composables/useCountryName'
import playersRepo from '@/db/repositories/playersRepo'
import { entityRoute } from '@/utils/inboxMessages'
import InboxPlayerSubject from './InboxPlayerSubject.vue'

/** Longer lists stay in the text, whose names are links too. */
const MOST_PLAYERS = 6

/** Who a message is about, each with the way to its screen. */
const props = defineProps<{ subjects: LocalizedEntity[]; clubsMap: Record<string, Club> }>()

const { t } = useI18n()
const countryName = useCountryName()

const players = shallowRef<Player[]>([])
const playerIds = computed(() =>
  props.subjects
    .filter(({ entity }) => entity === 'player')
    .slice(0, MOST_PLAYERS)
    .map(({ id }) => id),
)
watch(
  () => playerIds.value.join(),
  async () => {
    const ids = playerIds.value
    const loaded = await playersRepo.getByIds(ids)
    // Another message may have been opened meanwhile
    if (ids === playerIds.value) players.value = loaded
  },
  { immediate: true },
)

const others = computed(() => props.subjects.filter(({ entity }) => entity !== 'player'))

function detailOf({ entity, id }: LocalizedEntity): string {
  if (entity === 'competition') return t('player.competition')
  const country = props.clubsMap[id]?.countryCode
  return country ? countryName(country) : t('player.club')
}
</script>
