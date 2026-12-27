<template>
  <PageShell>
    <p v-if="loading || !club" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('staff.title')" :club="club" />
      <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>
      <p v-if="feedback" class="text-sm text-primary" role="status">{{ feedback }}</p>

      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiTile
          :label="t('staff.kpis.filled')"
          icon="badge"
          :value="`${filled}/${HIREABLE_ROLES.length}`"
          :hint="t('staff.kpis.filledHint')"
        />
        <KpiTile
          :label="t('staff.kpis.quality')"
          icon="star"
          :value="averageSkill"
          :hint="t('staff.kpis.qualityHint')"
        />
        <KpiTile
          :label="t('staff.kpis.wages')"
          icon="payments"
          :value="formatMonthlyWage(staffStore.wages)"
          :hint="t('staff.kpis.wagesHint')"
        />
        <KpiTile
          :label="t('staff.kpis.net')"
          icon="account_balance"
          :value="formatSignedMoney(projection?.weeklyNet ?? 0)"
          :hint="t('staff.kpis.netHint')"
        />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <StaffRoleCard
          v-for="{ role, members } in roles"
          :key="role"
          :role="role"
          :members="members"
          :date="date"
          :busy="busy"
          @search="searching = role === 'head_coach' ? null : role"
          @renew="renewing = $event"
          @dismiss="dismissing = $event"
        />
      </div>
    </div>

    <StaffCandidatesModal
      v-if="searching"
      :role="searching"
      :candidates="candidates"
      :busy="busy"
      @hire="hire"
      @close="searching = null"
    />
    <ConfirmDialog
      v-if="renewing"
      :title="t('staff.renewConfirm.title', { name: renewing.name })"
      :message="renewalMessage(renewing)"
      :confirm-label="t('staff.renew')"
      :busy="busy"
      @confirm="renew(renewing)"
      @cancel="renewing = null"
    />
    <ConfirmDialog
      v-if="dismissing"
      :title="t('staff.fireConfirm.title', { name: dismissing.name })"
      :message="
        t('staff.fireConfirm.message', {
          value: formatMoney(getStaffSeverance(dismissing, date)),
        })
      "
      :confirm-label="t('staff.fire')"
      :busy="busy"
      @confirm="dismiss(dismissing)"
      @cancel="dismissing = null"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { StaffMember, StaffRole } from '@eleven/shared-types'
import {
  generateStaffCandidates,
  getStaffRenewal,
  getStaffSeverance,
  getStaffSkill,
  HIREABLE_ROLES,
  type HireableRole,
} from '@eleven/simulation-engine'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import KpiTile from '@/components/app/KpiTile.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import PageShell from '@/components/base/PageShell.vue'
import StaffCandidatesModal from '@/components/staff/StaffCandidatesModal.vue'
import StaffRoleCard from '@/components/staff/StaffRoleCard.vue'
import { useClubFinances } from '@/composables/useClubFinances'
import { useSaveStore } from '@/stores/useSaveStore'
import { useStaffStore } from '@/stores/useStaffStore'
import { formatMonthYear } from '@/utils/formatters'
import { errorText, formatMonthlyWage } from '@/utils/gameText'
import { formatMoney, formatSignedMoney } from '@/utils/money'

const { t, locale } = useI18n()
const staffStore = useStaffStore()
const saveStore = useSaveStore()
const { loading, club, date, projection, reload } = useClubFinances()

const busy = ref(false)
const error = ref('')
const feedback = ref('')
const searching = ref<HireableRole | null>(null)
const renewing = ref<StaffMember | null>(null)
const dismissing = ref<StaffMember | null>(null)

const roles = computed(() => {
  const inRole = (role: StaffRole) => ({
    role,
    members: staffStore.staff
      .filter((member) => member.role === role)
      .sort((a, b) => getStaffSkill(b) - getStaffSkill(a)),
  })
  // Older careers may have hired a head coach, whose job is the manager's
  const headCoaches = inRole('head_coach')
  return [
    ...HIREABLE_ROLES.map((role) => inRole(role)),
    ...(headCoaches.members.length > 0 ? [headCoaches] : []),
  ]
})
const filled = computed(
  () => roles.value.filter(({ role, members }) => role !== 'head_coach' && members.length > 0).length,
)
const averageSkill = computed(() => {
  const { staff } = staffStore
  if (staff.length === 0) return '—'
  return Math.round(staff.reduce((sum, member) => sum + getStaffSkill(member), 0) / staff.length)
})
const candidates = computed(() =>
  club.value && searching.value
    ? generateStaffCandidates(
        club.value,
        searching.value,
        saveStore.currentSave?.id ?? '',
        date.value,
      )
    : [],
)

function renewalMessage(member: StaffMember): string {
  const { salary, contractUntil } = getStaffRenewal(member)
  return t('staff.renewConfirm.message', {
    value: formatMonthlyWage(salary),
    date: formatMonthYear(contractUntil, locale.value),
  })
}

async function run(action: () => Promise<void>, message: string) {
  busy.value = true
  error.value = ''
  feedback.value = ''
  try {
    await action()
    await reload()
    feedback.value = message
  } catch (cause) {
    error.value = errorText(cause)
  } finally {
    busy.value = false
    searching.value = null
    renewing.value = null
    dismissing.value = null
  }
}

const hire = (member: StaffMember) =>
  run(() => staffStore.hire(member), t('staff.hired', { name: member.name }))
const renew = (member: StaffMember) =>
  run(() => staffStore.renew(member), t('staff.renewed', { name: member.name }))
const dismiss = (member: StaffMember) =>
  run(() => staffStore.dismiss(member), t('staff.fired', { name: member.name }))
</script>
