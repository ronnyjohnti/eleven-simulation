<template>
  <div class="standings-view">
    <h1>{{ t('standings.title') }}</h1>

    <div v-if="!competition">
      <p>{{ t('common.loading') }}</p>
    </div>

    <div v-else>
      <h2>{{ competition.name }}</h2>
      <table class="standings-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{{ t('standings.club', 'Club') }}</th>
            <th>{{ t('standings.played', 'P') }}</th>
            <th>{{ t('standings.won', 'W') }}</th>
            <th>{{ t('standings.drawn', 'D') }}</th>
            <th>{{ t('standings.lost', 'L') }}</th>
            <th>{{ t('standings.goalsFor', 'GF') }}</th>
            <th>{{ t('standings.goalsAgainst', 'GA') }}</th>
            <th>{{ t('standings.goalDifference', 'GD') }}</th>
            <th>{{ t('standings.points', 'Pts') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, index) in standings"
            :key="row.clubId"
          >
            <td>{{ index + 1 }}</td>
            <td>{{ clubNames[row.clubId] || row.clubId }}</td>
            <td>{{ row.played }}</td>
            <td>{{ row.won }}</td>
            <td>{{ row.drawn }}</td>
            <td>{{ row.lost }}</td>
            <td>{{ row.goalsFor }}</td>
            <td>{{ row.goalsAgainst }}</td>
            <td>{{ row.goalsFor - row.goalsAgainst }}</td>
            <td><strong>{{ row.points }}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '../stores/useSaveStore'
import { competitionsRepo, clubsRepo } from '../db/repositories'
import type { Competition, Standing } from '@eleven/shared-types'

const { t } = useI18n()
const saveStore = useSaveStore()

const competition = ref<Competition | null>(null)
const standings = ref<Standing[]>([])
const clubNames = ref<Record<string, string>>({})

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    const comps = await competitionsRepo.getAll()
    const currentComp = comps.find(c => c.clubIds.includes(clubId)) || comps[0]

    if (currentComp) {
      competition.value = currentComp
      standings.value = currentComp.standings || []

      const allClubs = await clubsRepo.getAll()
      const names: Record<string, string> = {}
      for (const c of allClubs) {
        names[c.id] = c.name
      }
      clubNames.value = names
    }
  }
})
</script>
