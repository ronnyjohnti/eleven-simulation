<template>
  <div class="inbox-view">
    <h1>{{ t('inbox.title') }}</h1>
    <p>{{ t('inbox.noMessages') }}</p>
    <button>{{ t('inbox.advanceWeek') }}</button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
