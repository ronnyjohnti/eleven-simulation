<template>
  <div class="flex flex-col gap-3">
    <section class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3 space-y-3">
      <div class="space-y-1.5">
        <h3 class="text-xs text-on-surface-variant">{{ t('tactics.formation') }}</h3>
        <div class="grid grid-cols-3 gap-1">
          <button
            v-for="option in TACTICAL_FORMATIONS"
            :key="option"
            type="button"
            class="py-1.5 rounded-lg font-data text-xs font-bold cursor-pointer"
            :class="
              formation === option
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
            "
            :aria-pressed="formation === option"
            @click="$emit('formation', option)"
          >
            {{ option }}
          </button>
        </div>
      </div>
      <div class="space-y-1.5">
        <h3 class="text-xs text-on-surface-variant">{{ t('tacticsView.teamMentality') }}</h3>
        <SegmentedControl
          :options="styles"
          :model-value="tacticalStyle"
          @update:model-value="$emit('style', $event)"
        />
      </div>
      <div class="space-y-1.5">
        <h3 class="text-xs text-on-surface-variant">{{ t('match.tacticsWindow.presets') }}</h3>
        <div class="grid grid-cols-2 gap-1">
          <button
            v-for="preset in TACTICAL_PRESETS"
            :key="preset.id"
            type="button"
            class="px-2 py-1.5 rounded-lg text-xs font-semibold truncate cursor-pointer"
            :class="
              isActive(preset)
                ? 'bg-primary/20 text-primary'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
            "
            :aria-pressed="isActive(preset)"
            @click="$emit('preset', preset)"
          >
            {{ t(`match.presets.${preset.id}`) }}
          </button>
        </div>
      </div>
    </section>
    <TacticsInstructionsDeck
      class="!p-3 !space-y-2 !bg-surface-container-low !shadow-none"
      :instructions="instructions"
      @toggle-instruction="(instruction, isOn) => $emit('instruction', instruction, isOn)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Formation, TacticalInstruction, TacticalStyle } from '@eleven/shared-types'
import SegmentedControl from '@/components/app/SegmentedControl.vue'
import TacticsInstructionsDeck from '@/components/tactics/TacticsInstructionsDeck.vue'
import { TACTICAL_PRESETS, type TacticalPreset } from '@/utils/matchPitchSlots'
import { TACTICAL_FORMATIONS } from '@/utils/tacticsZones'

const props = defineProps<{
  formation: Formation
  tacticalStyle: TacticalStyle
  instructions: TacticalInstruction[]
}>()

defineEmits<{
  formation: [formation: Formation]
  style: [style: TacticalStyle]
  instruction: [instruction: TacticalInstruction, isOn: boolean]
  preset: [preset: TacticalPreset]
}>()

const { t } = useI18n()

const styles = computed(() =>
  (['defensive', 'balanced', 'offensive'] as const).map((id) => ({
    id,
    label: t(`tacticsView.mentalities.${id}`),
  })),
)

const isActive = ({ style, instructions }: TacticalPreset) =>
  props.tacticalStyle === style &&
  props.instructions.length === instructions.length &&
  instructions.every((instruction) => props.instructions.includes(instruction))
</script>
