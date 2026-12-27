<template>
  <AppModal
    wide
    :title="t('staff.candidatesFor', { role: t(`staff.roles.${role}`) })"
    :subtitle="t('staff.candidatesHint')"
    @close="$emit('close')"
  >
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <article
        v-for="candidate in candidates"
        :key="candidate.id"
        class="flex flex-col gap-3 p-4 rounded-lg bg-surface-container"
      >
        <div class="flex items-baseline justify-between gap-3 text-sm text-on-surface">
          <strong>{{ candidate.name }}</strong>
          <span class="font-data-mono text-lg font-bold">
            {{ Math.round(getStaffSkill(candidate)) }}
          </span>
        </div>
        <MeterBar :value="getStaffSkill(candidate)" :max="100" />
        <p class="text-xs text-on-surface">{{ describeEffect(candidate) }}</p>
        <FactList
          :facts="[
            {
              label: t('staff.wage'),
              value: formatMonthlyWage(candidate.salary),
            },
            {
              label: t('staff.contract'),
              value: formatMonthYear(candidate.contractUntil, locale),
            },
          ]"
        />
        <BaseButton class="mt-auto" :disabled="busy" @click="$emit('hire', candidate)">
          {{ t('staff.hire') }}
        </BaseButton>
      </article>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { StaffMember } from '@eleven/shared-types'
import { getStaffSkill, type HireableRole } from '@eleven/simulation-engine'
import AppModal from '@/components/app/AppModal.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FactList from '@/components/finances/FactList.vue'
import { useStaffEffectText } from '@/composables/useStaffEffectText'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage } from '@/utils/gameText'
import {  } from '@/utils/money'

defineProps<{ role: HireableRole; candidates: StaffMember[]; busy: boolean }>()
defineEmits<{ hire: [candidate: StaffMember]; close: [] }>()

const { t, locale } = useI18n()
const describeEffect = useStaffEffectText()
</script>
