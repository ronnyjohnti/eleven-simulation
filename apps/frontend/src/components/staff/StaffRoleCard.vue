<template>
  <SectionPanel :title="t(`staff.roles.${role}`)" :icon="STAFF_ROLE_ICONS[role]">
    <template v-if="members.length === 0">
      <p class="text-sm font-semibold text-on-surface">{{ t('staff.vacant') }}</p>
      <p class="text-xs text-on-surface-variant">{{ t(`staff.missing.${role}`) }}</p>
      <BaseButton class="mt-auto" @click="$emit('search')">
        {{ t('staff.seeCandidates') }}
      </BaseButton>
    </template>
    <div
      v-for="member in members"
      :key="member.id"
      class="flex flex-col gap-3 border-t border-outline-variant/15 pt-3 first-of-type:border-t-0 first-of-type:pt-0"
    >
      <div class="flex items-baseline justify-between gap-3 text-sm text-on-surface">
        <strong>{{ member.name }}</strong>
        <span class="font-data-mono text-lg font-bold">{{ Math.round(getStaffSkill(member)) }}</span>
      </div>
      <MeterBar :value="getStaffSkill(member)" :max="100" />
      <p class="text-xs text-on-surface">{{ describeEffect(member) }}</p>
      <FactList :facts="facts(member)" />
      <p v-if="canRenewStaff(member, date)" class="text-xs text-error font-semibold">
        {{ t('staff.expiring') }}
      </p>
      <div class="flex flex-wrap gap-1.5">
        <RowButton
          v-if="canRenewStaff(member, date)"
          icon="history_edu"
          tone="primary"
          :disabled="busy"
          @click="$emit('renew', member)"
        >
          {{ t('staff.renew') }}
        </RowButton>
        <RowButton
          icon="person_remove"
          tone="danger"
          :disabled="busy"
          @click="$emit('dismiss', member)"
        >
          {{ t('staff.fire') }}
        </RowButton>
      </div>
    </div>
  </SectionPanel>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { StaffMember, StaffRole } from '@eleven/shared-types'
import { canRenewStaff, getRoleSkills, getStaffSkill } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import RowButton from '@/components/app/RowButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FactList from '@/components/finances/FactList.vue'
import { useStaffEffectText } from '@/composables/useStaffEffectText'
import { formatMonthYear } from '@/utils/formatters'
import { STAFF_ROLE_ICONS } from '@/utils/staff'
import { formatMonthlyWage } from '@/utils/gameText'
import {  } from '@/utils/money'

defineProps<{ role: StaffRole; members: StaffMember[]; date: string; busy: boolean }>()
defineEmits<{ search: []; renew: [member: StaffMember]; dismiss: [member: StaffMember] }>()

const { t, locale } = useI18n()
const describeEffect = useStaffEffectText()

const facts = (member: StaffMember) => [
  ...getRoleSkills(member.role).map((key) => ({
    label: t(`staff.attributes.${key}`),
    value: String(member.attributes[key]),
  })),
  {
    label: t('staff.wage'),
    value: formatMonthlyWage(member.salary),
  },
  {
    label: t('staff.contract'),
    value: formatMonthYear(member.contractUntil, locale.value),
  },
]
</script>
