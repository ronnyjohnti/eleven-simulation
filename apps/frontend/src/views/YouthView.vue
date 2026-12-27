<template>
  <PageShell>
    <p v-if="loading || !club || !isReady" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('youth.title')" :club="club" />
      <p v-if="error || actionError" class="text-sm text-error" role="alert">
        {{ error || actionError }}
      </p>
      <p v-if="feedback" class="text-sm text-primary" role="status">{{ feedback }}</p>

      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiTile
          :label="t('youth.kpis.players')"
          icon="groups"
          :value="`${players.length}/${MAX_YOUTH_PLAYERS}`"
          :hint="t('youth.kpis.playersHint')"
        />
        <KpiTile
          :label="t('youth.kpis.best')"
          icon="star"
          :value="bestPotential"
          :hint="t('youth.kpis.bestHint')"
        />
        <KpiTile
          :label="t('youth.kpis.lastYear')"
          icon="hourglass_bottom"
          :value="lastYearCount"
          :hint="t('youth.kpis.lastYearHint', { age: LAST_ACADEMY_AGE + 1 })"
        />
        <KpiTile
          :label="t('youth.kpis.intake')"
          icon="event_repeat"
          :value="t('youth.kpis.intakeValue')"
          :hint="t('youth.kpis.intakeHint')"
        />
      </div>

      <YouthTable
        :players="players"
        :squad="squad"
        :potentials="potentials"
        @open="openPlayer = $event"
        @promote="promoting = $event"
        @release="releasing = $event"
      />
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <AcademyPanel :club="club" :busy="busy" @upgrade="upgradeAcademy" />
        <StaffInfluence :roles="['scout']" />
      </div>
    </div>

    <YouthPlayerModal
      v-if="openPlayer"
      :player="openPlayer"
      :potential="potentials.get(openPlayer.id) ?? [0, 0]"
      @close="openPlayer = null"
      @promote="((promoting = openPlayer), (openPlayer = null))"
    />
    <ConfirmDialog
      v-if="promoting"
      :title="t('youth.promoteConfirm.title', { name: promoting.name })"
      :message="
        t('youth.promoteConfirm.message', { wage: formatMonthlyWage(promoting.salary) })
      "
      :confirm-label="t('youth.actions.promote')"
      :busy="saving"
      @confirm="promote(promoting)"
      @cancel="promoting = null"
    />
    <ConfirmDialog
      v-if="releasing"
      :title="t('youth.releaseConfirm.title', { name: releasing.name })"
      :message="t('youth.releaseConfirm.message')"
      :confirm-label="t('youth.actions.release')"
      :busy="saving"
      @confirm="release(releasing)"
      @cancel="releasing = null"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { estimatePotential, LAST_ACADEMY_AGE, MAX_YOUTH_PLAYERS } from '@eleven/simulation-engine'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import KpiTile from '@/components/app/KpiTile.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import PageShell from '@/components/base/PageShell.vue'
import AcademyPanel from '@/components/finances/AcademyPanel.vue'
import StaffInfluence from '@/components/staff/StaffInfluence.vue'
import YouthPlayerModal from '@/components/youth/YouthPlayerModal.vue'
import YouthTable from '@/components/youth/YouthTable.vue'
import { useClubFinances } from '@/composables/useClubFinances'
import { useStaffStore } from '@/stores/useStaffStore'
import { useYouthStore } from '@/stores/useYouthStore'
import { formatCurrencyBRL } from '@/utils/formatters'
import { errorText, formatMonthlyWage } from '@/utils/gameText'

const { t } = useI18n()
const youthStore = useYouthStore()
const staffStore = useStaffStore()
const { loading, busy, actionError, clubId, club, date, squad, upgradeAcademy, reload } =
  useClubFinances()

const isReady = ref(false)
const saving = ref(false)
const error = ref('')
const feedback = ref('')
const openPlayer = ref<Player | null>(null)
const promoting = ref<Player | null>(null)
const releasing = ref<Player | null>(null)

const players = computed(() => youthStore.youthPlayers)
const potentials = computed(
  () =>
    new Map(
      players.value.map((player) => [
        player.id,
        estimatePotential(player, staffStore.effects.judgingPotential),
      ]),
    ),
)
const bestPotential = computed(() => {
  const [best] = [...potentials.value.values()].sort((a, b) => b[0] + b[1] - a[0] - a[1])
  return best ? best.join('–') : '—'
})
const lastYearCount = computed(
  () => players.value.filter(({ age }) => age >= LAST_ACADEMY_AGE).length,
)

async function run(action: () => Promise<void>) {
  saving.value = true
  error.value = ''
  feedback.value = ''
  try {
    await action()
  } catch (cause) {
    error.value = errorText(cause)
  } finally {
    saving.value = false
    promoting.value = null
    releasing.value = null
  }
}

const promote = (player: Player) =>
  run(async () => {
    await youthStore.promotePlayer(player.id)
    await reload()
    feedback.value = t('youth.promoted', { name: player.name })
  })
const release = (player: Player) =>
  run(async () => {
    await youthStore.releaseYouthPlayer(player.id)
    feedback.value = t('youth.released', { name: player.name })
  })

// A new season, started from the header, brings another generation
watch(
  [clubId, date],
  async () => {
    if (!clubId.value) return
    try {
      await youthStore.loadYouth()
    } catch (cause) {
      error.value = errorText(cause)
    } finally {
      isReady.value = true
    }
  },
  { immediate: true },
)
</script>
