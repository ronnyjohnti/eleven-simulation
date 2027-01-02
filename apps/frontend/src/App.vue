<template>
  <div class="app-shell">
    <StartHeader v-if="!route.path.startsWith('/game')" />

    <main class="app-main">
      <!-- Opening a career updates its data, so no screen may read or change it before that -->
      <RouterView v-if="isReady" />
      <p v-else class="loading">{{ t('common.loading') }}</p>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import StartHeader from '@/components/start/StartHeader.vue'
import { useSaveStore } from '@/stores/useSaveStore'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()

const isReady = ref(false)

onMounted(async () => {
  try {
    await router.isReady()
    // Outside the career nothing of it is opened
    if (route.path.startsWith('/game')) await saveStore.hydrate()
    else saveStore.closeCareer()
    if (!saveStore.currentSave && route.path.startsWith('/game')) {
      await router.replace({ name: 'saves' })
    }
  } finally {
    isReady.value = true
  }
})
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  color: var(--color-text);
}
.loading {
  padding: 24px;
  text-align: center;
  color: var(--color-text-secondary);
}
.app-main {
  flex: 1;
  background: var(--color-bg);
}
</style>
