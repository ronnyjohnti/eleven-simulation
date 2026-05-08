<template>
  <div class="squad-view">
    <h1>{{ t('squad.title') }}</h1>

    <div v-if="players.length === 0">
      <p>{{ t('common.empty') }}</p>
    </div>

    <table
      v-else
      class="squad-table"
    >
      <thead>
        <tr>
          <th>{{ t('squad.columns.name') }}</th>
          <th>{{ t('squad.columns.position') }}</th>
          <th>{{ t('squad.columns.age') }}</th>
          <th>{{ t('squad.columns.fitness') }}</th>
          <th>{{ t('squad.columns.morale') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="player in players"
          :key="player.id"
        >
          <td>{{ player.name }}</td>
          <td>{{ player.positions[0]?.code }}</td>
          <td>{{ player.age }}</td>
          <td>{{ Math.round(player.fitness) }}%</td>
          <td>{{ Math.round(player.morale) }}%</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '../stores/useSaveStore'
import { playersRepo } from '../db/repositories'
import type { Player } from '@eleven/shared-types'

const { t } = useI18n()
const saveStore = useSaveStore()

const players = ref<Player[]>([])

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    players.value = await playersRepo.getByClubId(clubId)
  }
})
</script>
