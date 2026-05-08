<template>
  <div class="register-view">
    <h1>{{ t('auth.register') }}</h1>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
