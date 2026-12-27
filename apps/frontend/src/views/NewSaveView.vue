<template>
  <PageShell>
    <PageHeader :title="t('newSave.title')" />
    <CareerSteps :steps="stepNames" :current="step" @select="step = $event" />

    <CareerModeStep v-if="step === 0" v-model="careerMode" />
    <p v-else-if="isLoading" class="text-sm text-on-surface-variant" role="status">
      {{ t('newSave.loadingDatabase') }}
    </p>
    <CareerDatabaseStep v-else-if="step === 1" v-model="databaseId" :databases="databases" />
    <div v-else class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
      <CareerClubStep
        v-if="content"
        v-model="clubId"
        :leagues="content.leagues"
        :clubs="content.clubs"
      />
      <ClubSummary
        v-if="selected && summary"
        v-model:name="careerName"
        class="order-first lg:order-none lg:sticky lg:top-20"
        :summary="summary"
        :league-name="selected.league.name"
      />
      <p v-else class="text-sm text-on-surface-variant">{{ t('newSave.selectClub') }}</p>
    </div>

    <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>

    <footer
      class="sticky bottom-0 z-20 flex justify-between gap-3 py-3 bg-[var(--color-bg)] border-t border-outline-variant/20"
    >
      <BaseButton variant="ghost" :disabled="isCreating" @click="goBack">
        {{ t('common.back') }}
      </BaseButton>
      <BaseButton v-if="step < 2" :disabled="isLoading || (step === 1 && !database)" @click="goNext">
        {{ t('common.next') }}
      </BaseButton>
      <BaseButton v-else :disabled="!selected || isCreating" @click="create">
        {{ isCreating ? t('newSave.creating') : t('newSave.start') }}
      </BaseButton>
    </footer>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/app/PageHeader.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import PageShell from '@/components/base/PageShell.vue'
import CareerClubStep from '@/components/new-career/CareerClubStep.vue'
import CareerDatabaseStep from '@/components/new-career/CareerDatabaseStep.vue'
import CareerModeStep from '@/components/new-career/CareerModeStep.vue'
import CareerSteps from '@/components/new-career/CareerSteps.vue'
import ClubSummary from '@/components/new-career/ClubSummary.vue'
import {
  listCareerDatabases,
  loadCareerDatabase,
  summarizeClub,
  type CareerDatabase,
  type CareerDatabaseContent,
} from '@/services/career-databases'
import { useSaveStore } from '@/stores/useSaveStore'
import type { CareerMode } from '@/utils/careers'
import { errorText } from '@/utils/gameText'
import { generateUuid } from '@/utils/uuid'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

const step = ref(0)
const careerMode = ref<CareerMode>('manager')
const databases = shallowRef<CareerDatabase[]>([])
const databaseId = ref('')
const content = shallowRef<(CareerDatabaseContent & { databaseId: string }) | null>(null)
const clubId = ref('')
const careerName = ref('')
const isLoading = ref(true)
const isCreating = ref(false)
const error = ref('')

const stepNames = computed(() => [
  t('newSave.stepCareer'),
  t('newSave.stepDatabase'),
  t('newSave.stepClub'),
])
const database = computed(
  () => databases.value.find(({ definition }) => definition.id === databaseId.value)?.definition,
)
const selected = computed(() => content.value?.clubs.find(({ club }) => club.id === clubId.value))
const summary = computed(() =>
  selected.value && content.value ? summarizeClub(selected.value, content.value.players) : null,
)

onMounted(async () => {
  databases.value = await listCareerDatabases()
  databaseId.value = databases.value[0]?.definition.id ?? ''
  isLoading.value = false
})

function goBack() {
  error.value = ''
  if (step.value === 0) void router.push({ name: 'saves' })
  else step.value--
}

async function goNext() {
  error.value = ''
  if (step.value === 1 && !(await loadContent())) return
  step.value++
}

async function loadContent(): Promise<boolean> {
  if (!database.value) return false
  if (content.value?.databaseId === databaseId.value) return true
  isLoading.value = true
  try {
    content.value = { databaseId: databaseId.value, ...(await loadCareerDatabase(database.value)) }
    clubId.value = ''
    return true
  } catch (cause) {
    error.value = t('newSave.loadError', { error: errorText(cause) })
    return false
  } finally {
    isLoading.value = false
  }
}

async function create() {
  if (!database.value || !selected.value || isCreating.value) return
  const { club, league } = selected.value
  const { id, startDate } = database.value
  const now = new Date().toISOString()
  isCreating.value = true
  error.value = ''
  try {
    await saveStore.createSave(
      {
        id: generateUuid(),
        name: careerName.value.trim() || club.name,
        version: '1.0',
        createdAt: now,
        updatedAt: now,
        currentDate: startDate,
        playerClubId: club.id,
        careerMode: careerMode.value,
        gender: 'male', // The only one the game has clubs and players for
        seasons: [],
      },
      { databaseId: id, leagueId: league.id, clubId: club.id, startDate },
    )
    await router.push({ name: 'home' })
  } catch (cause) {
    error.value = t('newSave.createError', { error: errorText(cause) })
  } finally {
    isCreating.value = false
  }
}
</script>
