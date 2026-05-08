<template>
  <div class="inbox-view">
    <h1>{{ t('inbox.title') }}</h1>
    <p>{{ t('inbox.noMessages') }}</p>
    <button
      :disabled="isAdvancing"
      @click="handleAdvanceWeek"
    >
      {{ isAdvancing ? t('common.loading') : t('inbox.advanceWeek') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCalendarStore } from '../stores/useCalendarStore'

const { t } = useI18n()
const calendarStore = useCalendarStore()

const isAdvancing = ref(false)

async function handleAdvanceWeek() {
  if (isAdvancing.value) return
  isAdvancing.value = true
  try {
    await calendarStore.advanceWeek()
  } finally {
    isAdvancing.value = false
  }
}
</script>
