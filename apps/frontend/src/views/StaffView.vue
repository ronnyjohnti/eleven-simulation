<template>
  <div class="staff-view">
    <h1>{{ t('staff.title') }}</h1>

    <button
      class="btn-hire"
      @click="showHireModal = true"
    >
      {{ t('staff.hire') }}
    </button>

    <div
      v-if="staffMembers.length === 0"
      class="empty-state"
    >
      <p>{{ t('staff.noStaff') }}</p>
    </div>

    <table
      v-else
      class="staff-table"
    >
      <thead>
        <tr>
          <th>{{ t('staff.columns.name') }}</th>
          <th>{{ t('staff.columns.role') }}</th>
          <th>{{ t('staff.columns.tactical') }}</th>
          <th>{{ t('staff.columns.technical') }}</th>
          <th>{{ t('staff.columns.motivating') }}</th>
          <th>{{ t('staff.columns.physiotherapy') }}</th>
          <th>{{ t('staff.columns.judgingAbility') }}</th>
          <th>{{ t('staff.columns.judgingPotential') }}</th>
          <th>{{ t('staff.columns.salary') }}</th>
          <th>{{ t('staff.columns.contract') }}</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="member in staffMembers"
          :key="member.id"
        >
          <td>{{ member.name }}</td>
          <td>{{ t(`staff.roles.${member.role}`) }}</td>
          <td>{{ member.attributes.tactical }}</td>
          <td>{{ member.attributes.technical }}</td>
          <td>{{ member.attributes.motivating }}</td>
          <td>{{ member.attributes.physiotherapy }}</td>
          <td>{{ member.attributes.judgingPlayerAbility }}</td>
          <td>{{ member.attributes.judgingPlayerPotential }}</td>
          <td>{{ formatCurrency(member.salary) }}</td>
          <td>{{ formatDate(member.contractUntil) }}</td>
          <td class="actions-cell">
            <button
              class="btn-renew"
              @click="renewContract(member)"
            >
              {{ t('staff.renew') }}
            </button>
            <button
              class="btn-fire"
              @click="confirmFire(member)"
            >
              {{ t('staff.fire') }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Fire confirmation dialog -->
    <div
      v-if="memberToFire"
      class="modal-overlay"
      @click.self="memberToFire = null"
    >
      <div class="modal">
        <p>{{ t('staff.fireConfirm', { name: memberToFire.name }) }}</p>
        <div class="modal-actions">
          <button
            class="btn-cancel"
            @click="memberToFire = null"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            class="btn-fire"
            @click="fireMember(memberToFire)"
          >
            {{ t('staff.fire') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Hire modal -->
    <div
      v-if="showHireModal"
      class="modal-overlay"
      @click.self="showHireModal = false"
    >
      <div class="modal modal-hire">
        <h2>{{ t('staff.candidates') }}</h2>
        <table class="staff-table">
          <thead>
            <tr>
              <th>{{ t('staff.columns.name') }}</th>
              <th>{{ t('staff.columns.role') }}</th>
              <th>{{ t('staff.columns.tactical') }}</th>
              <th>{{ t('staff.columns.technical') }}</th>
              <th>{{ t('staff.columns.salary') }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="candidate in candidates"
              :key="candidate.id"
            >
              <td>{{ candidate.name }}</td>
              <td>{{ t(`staff.roles.${candidate.role}`) }}</td>
              <td>{{ candidate.attributes.tactical }}</td>
              <td>{{ candidate.attributes.technical }}</td>
              <td>{{ formatCurrency(candidate.salary) }}</td>
              <td>
                <button
                  class="btn-hire"
                  @click="hireCandidate(candidate)"
                >
                  {{ t('staff.hire') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <button
          class="btn-cancel"
          style="margin-top: 16px"
          @click="showHireModal = false"
        >
          {{ t('common.close') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { addCareerMonths } from '@eleven/simulation-engine'
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import staffRepo from '@/db/repositories/staffRepo'
import type { StaffMember, StaffRole } from '@eleven/shared-types'

type StaffRecord = StaffMember & { clubId: string }

const { t, locale } = useI18n()
const saveStore = useSaveStore()

const staffMembers = ref<StaffRecord[]>([])
const memberToFire = ref<StaffRecord | null>(null)
const showHireModal = ref(false)
const candidates = ref<StaffRecord[]>([])

const CANDIDATE_NAMES = [
  'Carlos Mendes', 'Roberto Alves', 'Paulo Souza', 'José Lima', 'André Ferreira',
  'Lucas Rodrigues', 'Marcos Silva', 'Diego Costa', 'Felipe Santos', 'Bruno Oliveira',
]
const ROLES: StaffRole[] = ['head_coach', 'assistant', 'goalkeeper_coach', 'fitness', 'scout', 'doctor']

function generateCandidates(): StaffRecord[] {
  const clubId = saveStore.currentSave?.playerClubId ?? ''
  return CANDIDATE_NAMES.slice(0, 6).map((name, i) => ({
    id: `candidate-${Date.now()}-${i}`,
    clubId,
    name,
    role: ROLES[i % ROLES.length] ?? 'assistant',
    salary: 3000 + Math.floor(Math.random() * 7000),
    contractUntil: addCareerMonths(saveStore.currentSave?.currentDate ?? new Date().toISOString(), 24),
    attributes: {
      tactical: 40 + Math.floor(Math.random() * 50),
      technical: 40 + Math.floor(Math.random() * 50),
      motivating: 40 + Math.floor(Math.random() * 50),
      physiotherapy: 40 + Math.floor(Math.random() * 50),
      judgingPlayerAbility: 40 + Math.floor(Math.random() * 50),
      judgingPlayerPotential: 40 + Math.floor(Math.random() * 50),
    },
  }))
}

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    staffMembers.value = (await staffRepo.getByClubId(clubId)) as unknown as StaffRecord[]
  }
  candidates.value = generateCandidates()
})

async function hireCandidate(candidate: StaffRecord) {
  await staffRepo.add(candidate)
  staffMembers.value.push(candidate)
  candidates.value = generateCandidates()
  showHireModal.value = false
}

function confirmFire(member: StaffRecord) {
  memberToFire.value = member
}

async function fireMember(member: StaffRecord) {
  await staffRepo.remove(member.id)
  staffMembers.value = staffMembers.value.filter((m: StaffRecord) => m.id !== member.id)
  memberToFire.value = null
}

async function renewContract(member: StaffRecord) {
  const current = new Date(member.contractUntil)
  current.setFullYear(current.getFullYear() + 1)
  const raw = current.toISOString().split('T')[0] ?? current.toISOString()
  const updated: StaffRecord = { ...member, contractUntil: raw }
  await staffRepo.update(updated.id, updated as unknown as Partial<StaffMember>)
  const idx = staffMembers.value.findIndex((m: StaffRecord) => m.id === member.id)
  if (idx !== -1) staffMembers.value[idx] = updated
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(locale.value, { timeZone: 'UTC' })
}
</script>

<style scoped>
.staff-view {
  padding: 20px;
}
.btn-hire {
  margin-bottom: 16px;
  padding: 8px 16px;
  background: var(--color-primary);
  color: var(--color-surface);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.btn-fire {
  padding: 4px 10px;
  background: var(--color-danger);
  color: var(--color-surface);
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin-left: 4px;
}
.btn-renew {
  padding: 4px 10px;
  background: var(--color-accent);
  color: var(--color-surface);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.btn-cancel {
  padding: 6px 14px;
  background: var(--color-text-secondary);
  color: var(--color-surface);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.empty-state {
  margin-top: 24px;
  color: var(--color-text-secondary);
}
.staff-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;
}
.staff-table th,
.staff-table td {
  padding: 10px 12px;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
}
.actions-cell {
  white-space: nowrap;
}
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.modal {
  background: var(--color-surface);
  padding: 24px;
  border-radius: 8px;
  min-width: 320px;
}
.modal-hire {
  min-width: 700px;
  max-width: 90vw;
  overflow-x: auto;
}
.modal-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
