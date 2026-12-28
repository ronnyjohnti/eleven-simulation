<template>
  <PageShell>
    <header class="flex items-center gap-4">
      <ClubCrest :club="saveStore.playerClub" :club-id="clubId" :size="44" />
      <div class="flex flex-col gap-0.5 min-w-0">
        <h1 class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight font-semibold">
          {{ t('calendar.title') }}
        </h1>
        <p class="text-sm text-on-surface-variant truncate">{{ saveStore.playerClub?.name }}</p>
      </div>
      <RowButton class="ml-auto" icon="handshake" tone="primary" @click="isArranging = true">
        {{ t('calendar.friendlies.arrange') }}
      </RowButton>
    </header>
    <ClubCalendar v-if="clubId" :club-id="clubId" />
    <FriendlyDialog v-if="isArranging" @close="isArranging = false" />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import PageShell from '@/components/base/PageShell.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import RowButton from '@/components/app/RowButton.vue'
import ClubCalendar from '@/components/calendar/ClubCalendar.vue'
import FriendlyDialog from '@/components/calendar/FriendlyDialog.vue'

const { t } = useI18n()
const saveStore = useSaveStore()
const isArranging = ref(false)
const clubId = computed(() => saveStore.currentSave?.playerClubId ?? '')
</script>
