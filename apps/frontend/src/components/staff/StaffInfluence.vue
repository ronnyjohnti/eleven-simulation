<template>
  <SectionPanel :title="t('staff.influence')" icon="badge">
    <template #action>
      <RouterLink :to="{ name: 'staff' }" class="text-xs text-secondary hover:underline">
        {{ t('staff.manage') }}
      </RouterLink>
    </template>
    <ul class="flex flex-col">
      <li
        v-for="{ role, member } in rows"
        :key="role"
        class="flex flex-col gap-0.5 py-2 border-b border-outline-variant/10 last:border-b-0 text-sm text-on-surface"
      >
        <span class="font-semibold">
          {{ member?.name ?? t('staff.vacant') }}
          <span class="text-xs font-normal text-on-surface-variant">
            {{ t(`staff.roles.${role}`) }}
          </span>
        </span>
        <span class="text-xs text-on-surface-variant">
          {{ member ? describeEffect(member) : t(`staff.missing.${role}`) }}
        </span>
      </li>
    </ul>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getBestInRole, type HireableRole } from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { useStaffEffectText } from '@/composables/useStaffEffectText'
import { useStaffStore } from '@/stores/useStaffStore'

/** What the staff of these roles does for the screen it is shown in. */
const props = defineProps<{ roles: HireableRole[] }>()

const { t } = useI18n()
const staffStore = useStaffStore()
const describeEffect = useStaffEffectText()

const rows = computed(() =>
  props.roles.map((role) => ({ role, member: getBestInRole(staffStore.staff, role) })),
)
</script>
