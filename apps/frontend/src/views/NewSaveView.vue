<template>
  <div class="new-save-view">
    <h1>{{ t('newSave.title') }} ({{ currentStep }}/5)</h1>

    <div class="wizard-content">
      <!-- Step 1: Career Mode -->
      <div
        v-if="currentStep === 1"
        class="step"
      >
        <h2>{{ t('newSave.stepCareer') }}</h2>
        <div class="form-group">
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
          <div class="description">
            <p v-if="careerMode === 'manager'">
              {{ t('newSave.careerManagerDesc') }}
            </p>
            <p v-if="careerMode === 'coach'">
              {{ t('newSave.careerCoachDesc') }}
            </p>
            <p v-if="careerMode === 'director'">
              {{ t('newSave.careerDirectorDesc') }}
            </p>
          </div>
        </div>
      </div>

      <!-- Step 2: Gender -->
      <div
        v-if="currentStep === 2"
        class="step"
      >
        <h2>{{ t('newSave.stepGender') }}</h2>
        <div class="form-group">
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
      </div>

      <!-- Step 3: Database -->
      <div
        v-if="currentStep === 3"
        class="step"
      >
        <h2>{{ t('newSave.stepDatabase') }}</h2>
        <div class="form-group">
          <select
            v-model="selectedDatabaseId"
            required
          >
            <option
              value=""
              disabled
            >
              {{ t('newSave.selectDatabase') }}
            </option>
            <option
              v-for="db in databases"
              :key="db.id"
              :value="db.id"
            >
              {{ db.name }}
            </option>
          </select>
        </div>
      </div>

      <!-- Step 4: League -->
      <div
        v-if="currentStep === 4"
        class="step"
      >
        <h2>{{ t('newSave.stepLeague') }}</h2>
        <div class="form-group">
          <select
            v-model="selectedLeagueId"
            required
          >
            <option
              value=""
              disabled
            >
              {{ t('newSave.selectLeague') }}
            </option>
            <option
              v-for="lg in leagues"
              :key="lg.id"
              :value="lg.id"
            >
              {{ lg.name }}
            </option>
          </select>
        </div>
      </div>

      <!-- Step 5: Club -->
      <div
        v-if="currentStep === 5"
        class="step club-step"
      >
        <h2>{{ t('newSave.stepClub') }}</h2>
        <div class="form-group club-picker">
          <div class="club-select">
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
                {{ club.name }} ({{ club.shortName }})
              </option>
            </select>
          </div>

          <div
            v-if="clubPreview"
            class="club-preview"
          >
            <h3>{{ clubPreview.name }} ({{ clubPreview.shortName }})</h3>
            <ul>
              <li><strong>{{ t('newSave.preview.reputation') }}</strong> {{ clubPreview.reputation }}</li>
              <li><strong>{{ t('newSave.preview.gender') }}</strong> {{ t(GENDER_KEYS[clubPreview.gender]) }}</li>
              <li><strong>{{ t('newSave.preview.profile') }}</strong> {{ t(`newSave.preview.profiles.${clubPreview.aiProfile.type}`) }}</li>
              <li><strong>{{ t('newSave.preview.aggression') }}</strong> {{ clubPreview.aiProfile.spendingAggression }}</li>
              <li><strong>{{ t('newSave.preview.youthFocus') }}</strong> {{ clubPreview.aiProfile.youthFocus }}</li>
              <li><strong>{{ t('newSave.preview.tactic') }}</strong> {{ tacticLabel(clubPreview.aiProfile.tacticalPreference) }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <div class="wizard-actions">
      <div class="left">
        <button
          v-if="currentStep > 1"
          type="button"
          @click="currentStep--"
        >
          {{ t('common.back') }}
        </button>
        <RouterLink
          v-else
          to="/"
        >
          {{ t('common.back') }}
        </RouterLink>
      </div>

      <div class="right">
        <button
          v-if="currentStep < 5"
          type="button"
          :disabled="!isStepValid"
          @click="currentStep++"
        >
          {{ t('common.next') }}
        </button>
        <button
          v-else
          type="button"
          :disabled="!isStepValid"
          @click="handleCreate"
        >
          {{ t('newSave.start') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, RouterLink } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import {
  DATABASES,
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  FOREIGN_CLUBS,
  type ClubSeed,
  type DatabaseDefinition,
} from '@eleven/database-schema'
import {
  BUNDLED_DATABASE_ID,
  fetchBundledDatabase,
  findDatabase,
} from '@/services/bundled-database'
import { listCustomDatabaseDefinitions } from '@/services/custom-databases'
import { generateUuid } from '@/utils/uuid'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

const currentStep = ref(1)
const selectedDatabaseId = ref('')
const selectedLeagueId = ref('')
const selectedClubId = ref('')
const careerMode = ref<'manager' | 'coach' | 'director'>('manager')
const GENDER_KEYS = {
  male: 'newSave.genderMale',
  female: 'newSave.genderFemale',
  mixed: 'newSave.genderMixed',
} as const

function tacticLabel(preference: string): string {
  return preference === 'possession'
    ? t('tactics.instructionsList.possession')
    : t(`tactics.styles.${preference}`)
}

const gender = ref<'male' | 'female' | 'mixed'>('male')
const databases = ref<DatabaseDefinition[]>([...DATABASES, ...listCustomDatabaseDefinitions()])
const leagues = ref<DatabaseDefinition['leagues']>([])
const clubs = ref<ClubSeed[]>([])

const selectedDatabase = computed(() => databases.value.find(d => d.id === selectedDatabaseId.value))
const selectedLeague = computed(() => leagues.value.find(l => l.id === selectedLeagueId.value))
const clubPreview = computed(() => clubs.value.find(c => c.id === selectedClubId.value))

const isStepValid = computed(() => {
  if (currentStep.value === 1) return !!careerMode.value
  if (currentStep.value === 2) return !!gender.value
  if (currentStep.value === 3) return !!selectedDatabaseId.value
  if (currentStep.value === 4) return !!selectedLeagueId.value
  if (currentStep.value === 5) return !!selectedClubId.value
  return false
})

onMounted(async () => {
  try {
    if (!databases.value.some((db) => db.id === BUNDLED_DATABASE_ID)) {
      const { database } = await fetchBundledDatabase()
      if (database) databases.value = [database, ...databases.value]
    }
    // The real world is the default, unless something was chosen while it loaded
    selectedDatabaseId.value ||= BUNDLED_DATABASE_ID
  } catch {
    // Offline: the generated bases remain available
    selectedDatabaseId.value ||= DATABASES[0]?.id ?? ''
  }
})

watch(selectedDatabaseId, (newId) => {
  // Reset dependent selections
  selectedLeagueId.value = ''
  selectedClubId.value = ''
  clubs.value = []
  const db = databases.value.find(d => d.id === newId)
  leagues.value = db ? db.leagues : []
})

watch(selectedLeagueId, async (leagueId) => {
  selectedClubId.value = ''
  const league = leagues.value.find((l) => l.id === selectedLeagueId.value)
  if (!league) {
    clubs.value = []
    return
  }
  const set = new Set(league.clubIds)
  if (selectedDatabaseId.value === 'eleven-vanilla') {
    const allBuiltIn: ClubSeed[] = [
      ...BRAZIL_SERIE_A_CLUBS,
      ...BRAZIL_SERIE_B_CLUBS,
      ...FOREIGN_CLUBS,
    ]
    clubs.value = allBuiltIn.filter((c) => set.has(c.id))
  } else {
    const custom = await findDatabase(selectedDatabaseId.value)
    if (leagueId !== selectedLeagueId.value) return
    clubs.value = custom
      ? (custom.clubs.filter((c) => set.has(c.id)) as unknown as ClubSeed[])
      : []
  }
})

async function handleCreate() {
  if (!selectedClubId.value) {
    return;
  }

  const now = new Date().toISOString()
  const club = clubs.value.find((c) => c.id === selectedClubId.value)
  const db = selectedDatabase.value
  const league = selectedLeague.value
  if (!db || !league) return

  await saveStore.createSave({
    id: generateUuid(),
    name: club ? club.name : t('newSave.title'),
    version: '1.0',
    createdAt: now,
    updatedAt: now,
    currentDate: db.startDate,
    playerClubId: selectedClubId.value,
    careerMode: careerMode.value,
    gender: gender.value,
    seasons: [],
  }, {
    databaseId: db.id,
    leagueId: league.id,
    clubId: selectedClubId.value,
    startDate: db.startDate,
  })

  await router.push({ name: 'home' })
}
</script>

<style scoped>
.new-save-view {
  max-width: 600px;
  margin: 0 auto;
  padding: 2rem;
}

.wizard-content {
  min-height: 200px;
  margin-bottom: 2rem;
  padding: 1.5rem;
  background: var(--color-surface-muted);
  border-radius: 8px;
}

.step h2 {
  margin-top: 0;
  margin-bottom: 1.5rem;
  font-size: 1.25rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-group select {
  padding: 0.5rem;
  font-size: 1rem;
}

.description {
  font-size: 0.9rem;
  color: var(--color-text-secondary);
  line-height: 1.4;
}

.wizard-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.right {
  display: flex;
  gap: 1rem;
}

button {
  padding: 0.5rem 1.5rem;
  font-size: 1rem;
  cursor: pointer;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.club-step .club-picker {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.club-preview {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
}
</style>
