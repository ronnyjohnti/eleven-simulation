<template>
  <div class="saves-view">
    <h1>{{ t('saves.title') }}</h1>

    <div v-if="saveStore.saves.length === 0">
      <p>{{ t('saves.empty') }}</p>
    </div>

    <ul v-else>
      <li
        v-for="save in saveStore.saves"
        :key="save.id"
      >
        <strong>{{ save.name }}</strong>
        <p>{{ t('saves.currentDate', { date: save.currentDate }) }}</p>
        <button @click="handleLoadSave(save.id)">
          {{ t('saves.load') }}
        </button>
        <button @click="handleDeleteSave(save.id)">
          {{ t('saves.delete') }}
        </button>
      </li>
    </ul>

    <RouterLink to="/new-save">
      {{ t('saves.new') }}
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { onMounted } from 'vue'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

onMounted(async () => {
  await saveStore.listSaves()
})

async function handleLoadSave(id: string) {
  await saveStore.loadSave(id)
  await router.push('/game/inbox')
}

async function handleDeleteSave(id: string) {
  if (confirm(t('saves.deleteConfirm'))) {
    await saveStore.deleteSave(id)
  }
}
</script>
