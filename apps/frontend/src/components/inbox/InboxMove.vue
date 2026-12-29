<template>
  <div
    class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-5 rounded-xl bg-surface-container border border-outline-variant/15"
  >
    <template v-for="(id, index) in [fromId, toId]" :key="id">
      <span v-if="index === 1" class="flex flex-col items-center gap-1 text-primary">
        <span class="material-symbols-outlined text-[32px]">arrow_forward</span>
      </span>
      <RouterLink
        :to="{ name: 'club', params: { id } }"
        class="flex flex-col items-center gap-2 text-center text-on-surface hover:text-primary min-w-0"
      >
        <ClubCrest :club="clubsMap[id]" :club-id="id" :size="56" />
        <strong class="text-sm">{{ clubsMap[id]?.name ?? id }}</strong>
        <span class="text-xs text-on-surface-variant">
          {{ t(index === 0 ? 'inbox.move.from' : 'inbox.move.to') }}
        </span>
      </RouterLink>
    </template>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

/** A player that changed clubs, from one crest to the other. */
defineProps<{ fromId: string; toId: string; clubsMap: Record<string, Club> }>()

const { t } = useI18n()
</script>
