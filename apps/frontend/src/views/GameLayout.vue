<template>
  <div class="game-layout">
    <nav class="game-nav">
      <RouterLink :to="{ name: 'inbox' }">
        {{ t('nav.inbox') }}
      </RouterLink>
      <RouterLink :to="{ name: 'squad' }">
        {{ t('nav.squad') }}
      </RouterLink>
      <RouterLink :to="{ name: 'tactics' }">
        {{ t('nav.tactics') }}
      </RouterLink>
      <RouterLink :to="{ name: 'transfers' }">
        {{ t('nav.transfers') }}
      </RouterLink>
      <RouterLink :to="{ name: 'finances' }">
        {{ t('nav.finances') }}
      </RouterLink>
      <RouterLink :to="{ name: 'competitions' }">
        {{ t('nav.competitions') }}
      </RouterLink>
    </nav>
    <main class="game-main">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView } from 'vue-router'

const { t } = useI18n()
</script>
