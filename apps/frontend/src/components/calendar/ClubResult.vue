<template>
  <button
    v-if="outcome && match.result"
    type="button"
    class="inline-flex items-center justify-end gap-2 font-data-mono text-sm font-bold text-on-surface cursor-pointer"
    :title="t('calendar.viewMatch')"
    @click.stop="$emit('select')"
  >
    <span class="whitespace-nowrap">
      {{ match.result.homeGoals }} – {{ match.result.awayGoals }}
      <span
        v-if="match.result.penalties"
        class="text-[10px] font-normal text-on-surface-variant"
        :title="t('match.penaltyScore', {
            home: match.result.penalties.home,
            away: match.result.penalties.away,
          })"
      >
        ({{ match.result.penalties.home }}–{{ match.result.penalties.away }})
      </span>
    </span>
    <FormGuide :outcomes="[outcome]" />
  </button>
  <button
    v-else-if="match.status === 'live'"
    type="button"
    class="text-right text-xs font-bold text-error cursor-pointer"
    @click.stop="$emit('select')"
  >
    {{ t('calendar.live') }}
  </button>
  <span v-else class="text-right text-xs text-on-surface-variant">
    {{ t('calendar.toPlay') }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Match } from '@eleven/shared-types'
import FormGuide from '@/components/fixtures/FormGuide.vue'
import { matchOutcome } from '@/utils/fixtures'

const props = defineProps<{ match: Match; clubId: string }>()

defineEmits<{ select: [] }>()

const { t } = useI18n()
const outcome = computed(() => matchOutcome(props.match, props.clubId))
</script>
