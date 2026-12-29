<template>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <component
      :is="award.winner ? RouterLink : 'div'"
      v-for="award in awards"
      :key="award.id"
      :to="award.winner ? entityRoute(award.winner) : undefined"
      class="flex flex-col items-center gap-2 p-4 rounded-xl bg-surface-container border border-outline-variant/15 text-center text-on-surface hover:border-primary/40 min-w-0"
    >
      <span class="material-symbols-outlined text-[28px] text-tertiary-container">{{ award.icon }}</span>
      <span class="text-xs text-on-surface-variant">{{ t(`player.awards.${award.id}`) }}</span>
      <PlayerPhoto :player-id="award.winner?.id ?? ''" :name="award.name" :size="64" />
      <strong class="text-sm">{{ award.name }}</strong>
    </component>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { InboxMessage } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import { paramText, type EntityFinder } from '@/utils/gameText'
import { entitiesOf, entityRoute } from '@/utils/inboxMessages'

const AWARDS = [
  { id: 'mvp', param: 'mvp', icon: 'star' },
  { id: 'topScorer', param: 'scorer', icon: 'sports_soccer' },
  { id: 'topAssists', param: 'assister', icon: 'assistant_navigation' },
] as const

/** The best players of the season that ended. */
const props = defineProps<{ message: InboxMessage; find: EntityFinder }>()

const { t } = useI18n()

const awards = computed(() =>
  AWARDS.map(({ id, param, icon }) => {
    const text = props.message.text
    return {
      id,
      icon,
      winner: entitiesOf(props.message, param, props.find)[0],
      name: paramText(text?.body?.params?.[param] ?? text?.subtitle.params?.[param] ?? '—'),
    }
  }),
)
</script>
