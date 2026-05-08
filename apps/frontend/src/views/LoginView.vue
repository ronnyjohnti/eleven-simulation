<template>
  <div class="login-view">
    <h1>{{ t('auth.login') }}</h1>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
