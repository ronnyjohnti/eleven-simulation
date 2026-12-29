<template>
  <section
    class="bg-surface-container-lowest rounded-2xl p-5 space-y-4 shadow-lg border border-outline-variant/15"
    @click.stop
  >
    <div class="flex items-center justify-between">
      <span class="font-label-xs text-[11px] text-outline uppercase tracking-wider">
        {{ t('tacticsView.tacticalInstructions') }}
      </span>
    </div>

    <!-- Instruções Táticas (Com Bola / Sem Bola) -->
    <div class="space-y-3">
      <div class="flex items-center gap-1 bg-surface-container-low p-1 rounded-xl">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="flex-1 py-1.5 rounded-lg font-label-xs text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
          :class="
            activeTab === tab.id
              ? 'bg-surface-container-highest text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="space-y-2">
        <label
          v-for="inst in visibleInstructions"
          :key="inst.value"
          class="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="material-symbols-outlined text-[18px] text-secondary shrink-0">
              {{ inst.icon }}
            </span>
            <div class="flex flex-col min-w-0">
              <span class="font-label-md text-xs text-on-surface">{{ inst.label }}</span>
              <span class="font-label-xs text-[10px] text-outline truncate">{{ inst.desc }}</span>
            </div>
          </div>

          <input
            type="checkbox"
            class="sr-only peer"
            :checked="instructions.includes(inst.value)"
            @change="$emit('toggle-instruction', inst.value, ($event.target as HTMLInputElement).checked)"
          />
          <div
            class="w-10 h-5 rounded-full transition-colors relative shrink-0"
            :class="instructions.includes(inst.value) ? 'bg-primary' : 'bg-surface-variant'"
          >
            <span
              class="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface-container-lowest transition-transform"
              :class="instructions.includes(inst.value) ? 'translate-x-5' : ''"
            />
          </div>
        </label>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useScreenState } from '@/composables/useScreenState'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TacticalInstruction } from '@eleven/shared-types'

interface Props {
  instructions: TacticalInstruction[]
}

defineProps<Props>()

defineEmits<{
  (e: 'toggle-instruction', instruction: TacticalInstruction, enabled: boolean): void
}>()

const { t } = useI18n()

const activeTab = useScreenState<'with_ball' | 'without_ball'>('tactics.deck', () => 'with_ball')

const tabs = computed<Array<{ id: 'with_ball' | 'without_ball'; label: string }>>(() => [
  { id: 'with_ball', label: t('tacticsView.withBall') },
  { id: 'without_ball', label: t('tacticsView.withoutBall') },
])

const allInstructions = computed<Array<{
  tab: 'with_ball' | 'without_ball'
  value: TacticalInstruction
  label: string
  desc: string
  icon: string
}>>(() => [
  {
    tab: 'with_ball',
    value: 'possession',
    label: t('tactics.instructionsList.possession'),
    desc: t('tactics.instructionDesc.possession'),
    icon: 'passkey',
  },
  {
    tab: 'with_ball',
    value: 'counter_attack',
    label: t('tactics.instructionsList.counter_attack'),
    desc: t('tactics.instructionDesc.counter_attack'),
    icon: 'bolt',
  },
  {
    tab: 'with_ball',
    value: 'long_ball',
    label: t('tactics.instructionsList.long_ball'),
    desc: t('tactics.instructionDesc.long_ball'),
    icon: 'north_east',
  },
  {
    tab: 'without_ball',
    value: 'high_press',
    label: t('tactics.instructionsList.high_press'),
    desc: t('tactics.instructionDesc.high_press'),
    icon: 'speed',
  },
  {
    tab: 'without_ball',
    value: 'high_defensive_line',
    label: t('tactics.instructionsList.high_defensive_line'),
    desc: t('tactics.instructionDesc.high_defensive_line'),
    icon: 'vertical_align_top',
  },
  {
    tab: 'without_ball',
    value: 'low_defensive_line',
    label: t('tactics.instructionsList.low_defensive_line'),
    desc: t('tactics.instructionDesc.low_defensive_line'),
    icon: 'shield',
  },
])

const visibleInstructions = computed(() =>
  allInstructions.value.filter((i) => i.tab === activeTab.value),
)
</script>
