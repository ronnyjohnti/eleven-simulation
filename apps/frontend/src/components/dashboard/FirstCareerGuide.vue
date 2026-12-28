<template>
  <SectionPanel v-if="guide.isShown" :title="t('guide.title')" icon="explore">
    <template #action>
      <div class="flex items-center gap-3">
        <span class="font-data-mono text-xs text-on-surface-variant">
          {{ guide.doneCount }}/{{ GUIDE_STEPS.length }}
        </span>
        <RowButton :icon="isOver ? 'check' : 'close'" @click="guide.setShown(false)">
          {{ t(isOver ? 'guide.finish' : 'guide.dismiss') }}
        </RowButton>
      </div>
    </template>
    <p class="text-xs text-on-surface-variant">{{ t(isOver ? 'guide.over' : 'guide.intro') }}</p>
    <ol class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <li v-for="step in GUIDE_STEPS" :key="step.id">
        <component
          :is="step.id === 'advance' ? 'div' : RouterLink"
          v-bind="step.id === 'advance' ? {} : { to: { name: step.id } }"
          class="h-full flex items-start gap-2.5 p-3 rounded-lg border transition-colors"
          :class="[
            guide.isDone(step.id)
              ? 'border-primary/30 bg-primary/5'
              : 'border-outline-variant/20 bg-surface-container',
            step.id === 'advance' ? '' : 'hover:border-primary/60',
          ]"
        >
          <span
            class="material-symbols-outlined text-[20px]"
            :class="guide.isDone(step.id) ? 'text-primary' : 'text-on-surface-variant'"
          >
            {{ guide.isDone(step.id) ? 'check_circle' : step.icon }}
          </span>
          <span class="flex flex-col gap-0.5 min-w-0">
            <span class="text-sm font-semibold text-on-surface">
              {{ t(`guide.steps.${step.id}.title`) }}
            </span>
            <span class="text-xs text-on-surface-variant">
              {{ t(`guide.steps.${step.id}.text`) }}
            </span>
          </span>
        </component>
      </li>
    </ol>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import RowButton from '@/components/app/RowButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { GUIDE_STEPS, useGuideStore } from '@/stores/useGuideStore'

const { t } = useI18n()
const guide = useGuideStore()
const isOver = computed(() => guide.doneCount === GUIDE_STEPS.length)
</script>
