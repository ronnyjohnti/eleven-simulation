<template>
  <div class="flex flex-col gap-3">
    <RouterLink
      v-if="champion"
      :to="entityRoute(champion)"
      class="flex flex-col items-center gap-2 p-5 rounded-xl bg-tertiary-container/10 border border-tertiary-container/30 text-center text-on-surface hover:text-primary"
    >
      <ClubCrest :club="clubsMap[champion.id]" :club-id="champion.id" :size="72" />
      <span class="flex items-center gap-1.5 text-xs text-tertiary-container font-semibold">
        <span class="material-symbols-outlined text-[18px]">emoji_events</span>
        {{ t('inbox.season.champion') }}
      </span>
      <strong class="text-lg">{{ clubsMap[champion.id]?.name ?? champion.name }}</strong>
    </RouterLink>
    <div v-if="moves.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <section
        v-for="move in moves"
        :key="move.id"
        class="flex flex-col gap-2 p-4 rounded-xl bg-surface-container border border-outline-variant/15"
      >
        <h3
          class="flex items-center gap-1.5 text-sm font-bold"
          :class="move.id === 'promoted' ? 'text-primary' : 'text-error'"
        >
          <span class="material-symbols-outlined text-[18px]">
            {{ move.id === 'promoted' ? 'trending_up' : 'trending_down' }}
          </span>
          {{ t(`inbox.season.${move.id}`) }}
        </h3>
        <RouterLink
          v-for="club in move.clubs"
          :key="club.id"
          :to="entityRoute(club)"
          class="flex items-center gap-2 text-sm text-on-surface hover:text-primary min-w-0"
        >
          <ClubCrest :club="clubsMap[club.id]" :club-id="club.id" :size="22" />
          <span class="truncate">{{ clubsMap[club.id]?.name ?? club.name }}</span>
        </RouterLink>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import type { EntityFinder } from '@/utils/gameText'
import { entitiesOf, entityRoute } from '@/utils/inboxMessages'

/** The champion, and who changes division when there is one below. */
const props = defineProps<{
  message: InboxMessage
  clubsMap: Record<string, Club>
  find: EntityFinder
}>()

const { t } = useI18n()

const champion = computed(() => entitiesOf(props.message, 'club', props.find)[0])
const moves = computed(() =>
  (['promoted', 'relegated'] as const)
    .map((id) => ({ id, clubs: entitiesOf(props.message, id, props.find) }))
    .filter(({ clubs }) => clubs.length > 0),
)
</script>
