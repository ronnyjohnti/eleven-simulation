<template>
  <PitchBanner>
    <div class="flex flex-wrap items-center gap-6">
      <ClubCrest :club-id="save.playerClubId" :initials="crestInitials(save.name)" :size="88" />
      <div class="min-w-0 flex-1 basis-60">
        <p class="text-sm font-semibold opacity-80">{{ t('start.lastCareer') }}</p>
        <h2 class="font-headline-lg text-2xl lg:text-4xl tracking-tight break-words">
          {{ save.name }}
        </h2>
        <p class="mt-1 text-sm opacity-90">
          {{ t(CAREER_MODES[save.careerMode].label) }} · {{ formatGameDate(save.currentDate) }}
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-on-primary text-primary font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60 disabled:cursor-wait"
        :disabled="busy"
        @click="$emit('continue')"
      >
        <span class="material-symbols-outlined text-[22px]">play_arrow</span>
        {{ busy ? t('common.loading') : t('start.continue') }}
      </button>
    </div>
  </PitchBanner>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Save } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PitchBanner from './PitchBanner.vue'
import { CAREER_MODES, crestInitials } from '@/utils/careers'
import { formatGameDate } from '@/utils/gameText'

defineProps<{ save: Save; busy: boolean }>()
defineEmits<{ continue: [] }>()

const { t } = useI18n()
</script>
