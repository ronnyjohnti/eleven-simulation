<template>
  <SectionPanel :title="t('player.attributesMatrix')" icon="dataset">
    <section v-for="group in groups" :key="group.label" class="flex flex-col gap-3 pt-2">
      <h3 class="text-sm font-bold text-on-surface-variant">{{ group.label }}</h3>
      <dl class="flex flex-col gap-3">
        <div v-for="item in group.items" :key="item.key" class="flex items-center gap-4">
          <dt class="w-28 shrink-0 text-sm text-on-surface">{{ item.label }}</dt>
          <dd class="flex flex-1 items-center gap-4 min-w-0">
            <span class="flex-1 h-2.5 rounded-full bg-surface-container-highest overflow-hidden">
              <span
                class="block h-full rounded-full"
                :class="barClass(item.value)"
                :style="{ width: `${item.value}%` }"
              />
            </span>
            <strong class="w-8 text-right font-data-mono text-base text-on-surface">
              {{ item.value }}
            </strong>
          </dd>
        </div>
      </dl>
    </section>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerAttributes } from '@eleven/shared-types'
import SectionPanel from '@/components/app/SectionPanel.vue'

const props = defineProps<{ attributes: PlayerAttributes }>()

const { t } = useI18n()

const GROUPS = [
  { id: 'technical', keys: ['technique', 'passing', 'finishing'] },
  { id: 'physical', keys: ['physical', 'speed'] },
  { id: 'tacticalMental', keys: ['defending', 'reflexes'] },
] as const

const groups = computed(() =>
  GROUPS.map(({ id, keys }) => ({
    label: t(`player.${id}`),
    items: keys.map((key) => ({
      key,
      label: t(`tacticsView.attributes.${key}`),
      value: Math.round(props.attributes[key] ?? 0),
    })),
  })),
)

function barClass(value: number): string {
  if (value >= 80) return 'bg-primary'
  if (value >= 65) return 'bg-secondary'
  if (value >= 50) return 'bg-tertiary-container'
  return 'bg-outline'
}
</script>
