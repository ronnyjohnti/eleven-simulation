<template>
  <PageShell>
    <p
      v-if="loading || !club || !trainingStore.currentPlan"
      class="p-12 text-center text-sm text-on-surface-variant"
    >
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('training.title')" :club="club" />
      <p v-if="error || actionError" class="text-sm text-error" role="alert">
        {{ error || actionError }}
      </p>

      <TrainingKpis :players="squad" :change="change" :week-matches="weekMatches" />
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <TrainingPlanPanel
          class="lg:col-span-2"
          :sessions="sessions"
          :fatigue-factor="staffStore.effects.trainingFatigue"
          @change="saveSessions"
        />
        <div class="flex flex-col gap-5">
          <TrainingCenterPanel :club="club" :busy="busy" @upgrade="improveTrainingCenter" />
          <StaffInfluence :roles="['assistant', 'goalkeeper_coach', 'fitness']" />
        </div>
      </div>
      <TrainingSquadTable
        :players="squad"
        :club="club"
        :change="change"
        :effects="staffStore.effects"
      />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  addCareerDays,
  scheduledClubMatchesBefore,
  weeklyTrainingFitness,
  type TrainingSession,
} from '@eleven/simulation-engine'
import PageHeader from '@/components/app/PageHeader.vue'
import PageShell from '@/components/base/PageShell.vue'
import TrainingCenterPanel from '@/components/finances/TrainingCenterPanel.vue'
import StaffInfluence from '@/components/staff/StaffInfluence.vue'
import TrainingKpis from '@/components/training/TrainingKpis.vue'
import TrainingPlanPanel from '@/components/training/TrainingPlanPanel.vue'
import TrainingSquadTable from '@/components/training/TrainingSquadTable.vue'
import { useClubFinances } from '@/composables/useClubFinances'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useStaffStore } from '@/stores/useStaffStore'
import { useTrainingStore } from '@/stores/useTrainingStore'
import { errorText } from '@/utils/gameText'

const { t } = useI18n()
const trainingStore = useTrainingStore()
const staffStore = useStaffStore()
const calendarStore = useCalendarStore()
const { loading, busy, actionError, club, clubId, date, squad, improveTrainingCenter } =
  useClubFinances()

const error = ref('')
const sessions = computed<TrainingSession[]>(() => trainingStore.currentPlan?.sessions ?? [])
const change = computed(() =>
  weeklyTrainingFitness(sessions.value, staffStore.effects.trainingFatigue),
)
const weekMatches = computed(
  () =>
    scheduledClubMatchesBefore(
      calendarStore.upcomingMatches,
      clubId.value,
      addCareerDays(date.value, 7),
    ).length,
)

async function run(action: () => Promise<void>) {
  error.value = ''
  try {
    await action()
  } catch (cause) {
    error.value = errorText(cause)
  }
}

const saveSessions = (plan: TrainingSession[]) => run(() => trainingStore.setSessions(plan))

onMounted(() => run(trainingStore.loadCurrentPlan))
</script>
