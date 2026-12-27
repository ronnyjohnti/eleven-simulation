<template>
  <article
    class="save-row flex flex-wrap items-center gap-4 p-4 bg-surface-container-low rounded-xl border border-outline-variant/15"
  >
    <ClubCrest :club-id="save.playerClubId" :initials="crestInitials(save.name)" :size="40" />
    <div class="min-w-0 flex-1 basis-48">
      <h3 class="name text-sm font-semibold text-on-surface break-words">{{ save.name }}</h3>
      <p class="text-xs text-on-surface-variant">
        {{ t(CAREER_MODES[save.careerMode].label) }} ·
        {{ t('saves.currentDate', { date: formatGameDate(save.currentDate) }) }}
      </p>
      <p class="text-xs text-on-surface-variant">
        {{ t('saves.lastPlayed', { date: lastPlayed }) }}
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <RowButton icon="play_arrow" tone="primary" :disabled="busy" @click="$emit('open')">
        {{ t('saves.load') }}
      </RowButton>
      <RowButton icon="download" :disabled="busy" @click="$emit('export')">
        {{ t('saves.export') }}
      </RowButton>
      <RowButton icon="delete" tone="danger" :disabled="busy" @click="$emit('remove')">
        {{ t('common.delete') }}
      </RowButton>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Save } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import RowButton from '@/components/app/RowButton.vue'
import { CAREER_MODES, crestInitials } from '@/utils/careers'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{ save: Save; busy: boolean }>()
defineEmits<{ open: []; export: []; remove: [] }>()

const { t, locale } = useI18n()

// A moment in the player's own day, unlike the dates of the game
const lastPlayed = computed(() =>
  new Date(props.save.updatedAt).toLocaleString(locale.value, {
    dateStyle: 'short',
    timeStyle: 'short',
  }),
)
</script>
