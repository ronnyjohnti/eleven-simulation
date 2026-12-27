<template>
  <PageShell>
    <PageHeader :title="t('settings.title')" :subtitle="t('settings.subtitle')" />
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div class="flex flex-col gap-5 min-w-0">
        <GameSettings />
        <AppearanceSettings />
      </div>
      <div class="flex flex-col gap-5 min-w-0">
        <DataSettings :in-career="inCareer" />
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/app/PageHeader.vue'
import PageShell from '@/components/base/PageShell.vue'
import AppearanceSettings from '@/components/settings/AppearanceSettings.vue'
import DataSettings from '@/components/settings/DataSettings.vue'
import GameSettings from '@/components/settings/GameSettings.vue'

const { t } = useI18n()

// The same options open from the start screen, where no career may be changed
const inCareer = useRoute().path.startsWith('/game')
</script>
