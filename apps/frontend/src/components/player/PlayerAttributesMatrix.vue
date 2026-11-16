<template>
  <div class="bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 flex flex-col gap-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-outline-variant/60">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-secondary text-[20px]">dataset</span>
        <h2 class="text-headline-sm font-headline-sm text-on-surface font-bold">
          {{ t('player.attributesMatrix') }}
        </h2>
      </div>
      <div class="flex items-center gap-3 text-[11px] font-label-xs">
        <span class="text-primary font-bold flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-primary-container"></span> 80+
        </span>
        <span class="text-secondary font-bold flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-secondary-container"></span> 65-79
        </span>
        <span class="text-tertiary-container font-bold flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-tertiary-container"></span> 50-64
        </span>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <!-- Col 1: Técnicos -->
      <div class="flex flex-col gap-2 bg-surface-container p-3 rounded border border-outline-variant/50">
        <div class="flex items-center justify-between pb-1 border-b border-outline-variant/60">
          <span class="text-label-xs font-label-xs text-primary uppercase font-bold tracking-wider">
            {{ t('player.technical') }}
          </span>
        </div>
        <div
          v-for="item in technicalList"
          :key="item.key"
          class="flex items-center justify-between text-body-sm py-1 border-b border-outline-variant/20 last:border-b-0"
        >
          <span class="text-on-surface">{{ item.label }}</span>
          <span
            class="px-2 py-0.5 rounded font-data-mono font-bold text-label-xs"
            :class="badgeClass(item.value)"
          >
            {{ Math.round(item.value) }}
          </span>
        </div>
      </div>

      <!-- Col 2: Físicos -->
      <div class="flex flex-col gap-2 bg-surface-container p-3 rounded border border-outline-variant/50">
        <div class="flex items-center justify-between pb-1 border-b border-outline-variant/60">
          <span class="text-label-xs font-label-xs text-secondary uppercase font-bold tracking-wider">
            {{ t('player.physical') }}
          </span>
        </div>
        <div
          v-for="item in physicalList"
          :key="item.key"
          class="flex items-center justify-between text-body-sm py-1 border-b border-outline-variant/20 last:border-b-0"
        >
          <span class="text-on-surface">{{ item.label }}</span>
          <span
            class="px-2 py-0.5 rounded font-data-mono font-bold text-label-xs"
            :class="badgeClass(item.value)"
          >
            {{ Math.round(item.value) }}
          </span>
        </div>
      </div>

      <!-- Col 3: Táticos / Mentais / Defensivos -->
      <div class="flex flex-col gap-2 bg-surface-container p-3 rounded border border-outline-variant/50">
        <div class="flex items-center justify-between pb-1 border-b border-outline-variant/60">
          <span class="text-label-xs font-label-xs text-tertiary-container uppercase font-bold tracking-wider">
            {{ t('player.tacticalMental') }}
          </span>
        </div>
        <div
          v-for="item in tacticalList"
          :key="item.key"
          class="flex items-center justify-between text-body-sm py-1 border-b border-outline-variant/20 last:border-b-0"
        >
          <span class="text-on-surface">{{ item.label }}</span>
          <span
            class="px-2 py-0.5 rounded font-data-mono font-bold text-label-xs"
            :class="badgeClass(item.value)"
          >
            {{ Math.round(item.value) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerAttributes } from '@eleven/shared-types'

const props = defineProps<{
  attributes: PlayerAttributes
}>()

const { t } = useI18n()

interface AttributeItem {
  key: keyof PlayerAttributes
  label: string
  value: number
}

const technicalList = computed<AttributeItem[]>(() => [
  { key: 'technique', label: t('tacticsView.attributes.technique'), value: props.attributes?.technique ?? 0 },
  { key: 'passing', label: t('tacticsView.attributes.passing'), value: props.attributes?.passing ?? 0 },
  { key: 'finishing', label: t('tacticsView.attributes.finishing'), value: props.attributes?.finishing ?? 0 },
])

const physicalList = computed<AttributeItem[]>(() => [
  { key: 'physical', label: t('tacticsView.attributes.physical'), value: props.attributes?.physical ?? 0 },
  { key: 'speed', label: t('tacticsView.attributes.speed'), value: props.attributes?.speed ?? 0 },
])

const tacticalList = computed<AttributeItem[]>(() => [
  { key: 'defending', label: t('tacticsView.attributes.defending'), value: props.attributes?.defending ?? 0 },
  { key: 'reflexes', label: t('tacticsView.attributes.reflexes'), value: props.attributes?.reflexes ?? 0 },
])

function badgeClass(val: number): string {
  if (val >= 80) return 'bg-primary/20 text-primary border border-primary/30'
  if (val >= 65) return 'bg-secondary/20 text-secondary border border-secondary/30'
  if (val >= 50) return 'bg-tertiary-container/20 text-tertiary-container border border-tertiary-container/30'
  return 'bg-surface-variant text-outline'
}
</script>
