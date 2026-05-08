<template>
  <div class="new-save-view">
    <h1>{{ t('newSave.title') }}</h1>
    <RouterLink to="/">{{ t('common.back') }}</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()
</script>
