<template>
  <div class="new-save-view">
    <h1>{{ t('newSave.title') }}</h1>

    <form @submit.prevent="handleCreate">
      <div class="form-group">
        <label>{{ t('newSave.stepCareer') }}</label>
        <select
          v-model="careerMode"
          required
        >
          <option value="manager">
            {{ t('newSave.careerManager') }}
          </option>
          <option value="coach">
            {{ t('newSave.careerCoach') }}
          </option>
          <option value="director">
            {{ t('newSave.careerDirector') }}
          </option>
        </select>
      </div>

      <div class="form-group">
        <label>{{ t('newSave.stepGender') }}</label>
        <select
          v-model="gender"
          required
        >
          <option value="male">
            {{ t('newSave.genderMale') }}
          </option>
          <option value="female">
            {{ t('newSave.genderFemale') }}
          </option>
          <option value="mixed">
            {{ t('newSave.genderMixed') }}
          </option>
        </select>
      </div>

      <div class="form-group">
        <label>{{ t('newSave.stepClub') }}</label>
        <select
          v-model="selectedClubId"
          required
        >
          <option
            value=""
            disabled
          >
            {{ t('newSave.selectClub') }}
          </option>
          <option
            v-for="club in clubs"
            :key="club.id"
            :value="club.id"
          >
            {{ club.name }}
          </option>
        </select>
      </div>

      <div class="actions">
        <button type="submit">
          {{ t('newSave.start') }}
        </button>
        <RouterLink to="/">
          {{ t('common.back') }}
        </RouterLink>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, RouterLink } from 'vue-router'
import { useSaveStore } from '../stores/useSaveStore'
import { clubsRepo } from '../db/repositories'
import type { Club } from '@eleven/shared-types'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

const selectedClubId = ref('')
const careerMode = ref<'manager' | 'coach' | 'director'>('manager')
const gender = ref<'male' | 'female' | 'mixed'>('male')
const clubs = ref<Club[]>([])

onMounted(async () => {
  clubs.value = await clubsRepo.getAll()
})

async function handleCreate() {
  if (!selectedClubId.value) return

  const now = new Date().toISOString()
  const club = clubs.value.find((c) => c.id === selectedClubId.value)

  await saveStore.createSave({
    id: crypto.randomUUID(),
    name: club ? club.name : t('newSave.title'),
    version: '1.0',
    createdAt: now,
    updatedAt: now,
    currentDate: now,
    playerClubId: selectedClubId.value,
    careerMode: careerMode.value,
    gender: gender.value,
    seasons: []
  })

  router.push('/game/inbox')
}
</script>
