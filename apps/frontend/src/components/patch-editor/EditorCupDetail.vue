<template>
  <div class="flex flex-col gap-5">
    <EditorDetailHeader
      :id="cup.id"
      :name="cup.name"
      :country="cup.country"
      @back="$emit('back')"
      @duplicate="$emit('duplicate')"
      @remove="$emit('remove')"
    />
    <p
      class="flex items-start gap-2 px-3 py-2 rounded-lg text-sm"
      :class="status.isReady ? 'bg-primary/10 text-primary' : 'bg-error/10 text-error'"
      role="status"
    >
      <span class="material-symbols-outlined text-[18px]">
        {{ status.isReady ? 'check_circle' : 'error' }}
      </span>
      {{ t(`patchEditor.cups.${status.key}`, status.params) }}
    </p>
    <TabsNav v-model="tab" :tabs="tabs" />

    <EditorCupPhases v-if="tab === 'phases'" :cup="cup" :problem-phase="problemPhase" />

    <div v-else-if="tab === 'general'" class="flex flex-col gap-5">
      <div class="fields">
        <label class="field">
          {{ t('patchEditor.catalog.name') }}
          <input v-model="own.name" type="text" />
        </label>
        <label class="field">
          {{ t('patchEditor.leagues.type') }}
          <select value="cup" @change="$emit('convert')">
            <option value="cup">{{ t('patchEditor.fields.typeCup') }}</option>
            <option value="league">{{ t('patchEditor.fields.typeLeague') }}</option>
          </select>
        </label>
        <EditorCountry v-model="own.country" :empty-label="t('patchEditor.cups.anyCountry')" />
        <label class="field">
          {{ t('patchEditor.currency') }}
          <EditorCurrencySelect v-model="own.currency" :country="cup.country" />
        </label>
      </div>
      <EditorBlock :title="t('patchEditor.season.title')">
        <div class="fields">
          <EditorSeasonFields v-model:season="own.season" kind="cup" />
          <label class="field">
            {{ t('patchEditor.cups.matchDay') }}
            <select
              :value="cup.daysAfterLeague ?? CUP_DAYS[0]"
              @change="own.daysAfterLeague = Number(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="days in CUP_DAYS" :key="days" :value="days">
                {{ t('patchEditor.cups.daysAfter', { days }) }}
              </option>
            </select>
          </label>
        </div>
      </EditorBlock>
    </div>

    <EditorCupPrizes v-else-if="tab === 'prizes'" :cup="cup" />
    <EditorCupRules v-else-if="tab === 'rules'" :cup="cup" />
    <EditorCupGuests v-else v-model:guests="own.guestClubs" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition } from '@eleven/shared-types'
import TabsNav from '@/components/app/TabsNav.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { cupStatus } from '@/utils/cupStatus'
import EditorBlock from './EditorBlock.vue'
import EditorCountry from './EditorCountry.vue'
import EditorCupGuests from './EditorCupGuests.vue'
import EditorCupPhases from './EditorCupPhases.vue'
import EditorCupPrizes from './EditorCupPrizes.vue'
import EditorCupRules from './EditorCupRules.vue'
import EditorCurrencySelect from './EditorCurrencySelect.vue'
import EditorDetailHeader from './EditorDetailHeader.vue'
import EditorSeasonFields from './EditorSeasonFields.vue'

/** Days after the league round, so that a club in two cups does not play both on the same day. */
const CUP_DAYS = [3, 4, 5]

const props = defineProps<{ cup: CupDefinition }>()
defineEmits<{ back: []; convert: []; duplicate: []; remove: [] }>()

const { t } = useI18n()
const { leagues, clubs } = usePatchEditorContext()

// The cup is part of the open patch, which the editor changes in place
const own = computed(() => props.cup)
const status = computed(() => cupStatus(props.cup, leagues.value, clubs.value))
const problemPhase = computed(() =>
  status.value.isReady ? 0 : Number(status.value.params['phase'] ?? 0),
)

type Tab = 'phases' | 'general' | 'rules' | 'prizes' | 'guests'
const tab = ref<Tab>('phases')
const tabs = computed(() => [
  {
    id: 'phases' as const,
    label: `${t('patchEditor.cups.phases')} (${props.cup.phases.length})`,
    icon: 'account_tree',
  },
  { id: 'general' as const, label: t('patchEditor.tabs.general'), icon: 'info' },
  { id: 'rules' as const, label: t('patchEditor.detail.rules'), icon: 'gavel' },
  { id: 'prizes' as const, label: t('competitions.info.prizes'), icon: 'payments' },
  {
    id: 'guests' as const,
    label: `${t('patchEditor.cups.guests')} (${props.cup.guestClubs?.length ?? 0})`,
    icon: 'group_add',
  },
])
</script>

<style scoped src="./editor-fields.css"></style>
