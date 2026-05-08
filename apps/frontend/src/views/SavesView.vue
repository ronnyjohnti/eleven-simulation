<template>
  <div class="saves-view">
    <h1>{{ t('saves.title') }}</h1>
    <p>{{ t('saves.empty') }}</p>
    <RouterLink to="/new-save">{{ t('saves.new') }}</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

const { t } = useI18n()
</script>
