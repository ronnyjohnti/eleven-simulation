<template>
  <SectionPanel :title="t('player.awards.title')" icon="emoji_events">
    <p v-if="awards.length === 0" class="text-center text-outline text-body-sm py-2">
      {{ t('player.awards.empty') }}
    </p>
    <ul v-else class="flex flex-col divide-y divide-outline-variant/30">
      <li v-for="(award, index) in newestFirst" :key="index" class="flex items-center gap-3 py-2">
        <span class="material-symbols-outlined text-primary text-[20px]">{{ ICONS[award.type] }}</span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-bold text-on-surface">{{ t(`player.awards.${award.type}`) }}</p>
          <p class="text-xs text-on-surface-variant truncate">
            {{ award.competitionName }} {{ award.seasonId }} • {{ clubNames.get(award.clubId) ?? '—' }}
          </p>
        </div>
        <span class="text-xs font-bold text-on-surface whitespace-nowrap">{{ valueOf(award) }}</span>
      </li>
    </ul>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerAward, PlayerAwardType } from '@eleven/shared-types'
import SectionPanel from '@/components/app/SectionPanel.vue'

const props = defineProps<{ awards: PlayerAward[]; clubNames: Map<string, string> }>()

const { t } = useI18n()

const ICONS: Record<PlayerAwardType, string> = {
  mvp: 'star',
  topScorer: 'sports_soccer',
  topAssists: 'assistant_navigation',
}

const newestFirst = computed(() =>
  [...props.awards].sort((a, b) => b.seasonId.localeCompare(a.seasonId)),
)

function valueOf({ type, value }: PlayerAward): string {
  if (type === 'mvp') return t('player.awards.rating', { value: value.toFixed(1) })
  return t(`player.awards.${type === 'topScorer' ? 'goals' : 'assists'}`, { count: value }, value)
}
</script>
