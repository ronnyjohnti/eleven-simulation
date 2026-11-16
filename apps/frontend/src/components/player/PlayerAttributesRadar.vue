<template>
  <div class="bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/60">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-[20px]">radar</span>
        <h2 class="text-headline-sm font-headline-sm text-on-surface font-bold">
          {{ t('player.technicalRadar') }}
        </h2>
      </div>
      <div class="flex items-center gap-2 text-label-xs font-label-xs text-outline">
        <span class="inline-block w-2 h-2 rounded-full bg-primary-container"></span>
        {{ t('player.profile') }}
      </div>
    </div>

    <!-- Radar Graphic & Macro Score breakdown -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <!-- Radar SVG -->
      <div class="md:col-span-6 flex flex-col items-center justify-center p-2 relative">
        <svg class="w-full max-w-[280px] h-auto overflow-visible" viewBox="0 0 300 280">
          <!-- Concentric Web Rings (100%, 66%, 33%) -->
          <polygon
            :points="ringPoints(1)"
            fill="none"
            stroke="var(--color-outline-variant, #3b4a3d)"
            stroke-width="1.5"
          />
          <polygon
            :points="ringPoints(0.66)"
            fill="none"
            stroke="var(--color-outline-variant, #3b4a3d)"
            stroke-dasharray="3 3"
            stroke-width="1"
          />
          <polygon
            :points="ringPoints(0.33)"
            fill="none"
            stroke="var(--color-outline-variant, #3b4a3d)"
            stroke-width="1"
          />

          <!-- Spoke Lines -->
          <line
            v-for="(axis, idx) in axes"
            :key="'spoke-' + idx"
            :x1="center.x"
            :y1="center.y"
            :x2="axisVertex(idx, 1).x"
            :y2="axisVertex(idx, 1).y"
            stroke="var(--color-outline-variant, #3b4a3d)"
            stroke-width="1"
          />

          <!-- Player Polygon Filled -->
          <polygon
            :points="polygonPoints"
            fill="rgba(0, 230, 118, 0.22)"
            stroke="var(--color-primary-container, #00e676)"
            stroke-width="2.5"
          />

          <!-- Data Node Points -->
          <circle
            v-for="(pt, idx) in plottedPoints"
            :key="'point-' + idx"
            :cx="pt.x"
            :cy="pt.y"
            r="4"
            fill="var(--color-primary-container, #00e676)"
          />

          <!-- Axis Labels -->
          <text
            v-for="(axis, idx) in axes"
            :key="'label-' + idx"
            :x="labelPos(idx).x"
            :y="labelPos(idx).y"
            :text-anchor="labelAnchor(idx)"
            fill="var(--color-on-surface, #dee2f3)"
            font-family="Space Grotesk, sans-serif"
            font-size="10"
            font-weight="700"
          >
            {{ axis.label }} ({{ Math.round(axis.value) }})
          </text>
        </svg>
      </div>

      <!-- Breakdown score summary bars -->
      <div class="md:col-span-6 flex flex-col gap-2">
        <div
          v-for="axis in axes"
          :key="axis.key"
          class="flex items-center justify-between p-2 rounded bg-surface-container border border-outline-variant/60"
        >
          <span class="text-body-sm font-semibold text-on-surface truncate pr-2">
            {{ axis.label }}
          </span>
          <div class="flex items-center gap-2 shrink-0">
            <div class="w-24 bg-surface-container-high h-2 rounded overflow-hidden">
              <div
                class="h-full rounded"
                :style="{
                  width: `${Math.min(100, Math.max(5, Math.round(axis.value)))}%`,
                  backgroundColor: getAttributeColor(axis.value),
                }"
              />
            </div>
            <span
              class="text-data-mono font-data-mono font-bold text-label-md w-7 text-right"
              :style="{ color: getAttributeColor(axis.value) }"
            >
              {{ Math.round(axis.value) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerAttributes } from '@eleven/shared-types'

const props = withDefaults(
  defineProps<{
    attributes: PlayerAttributes
    isGoalkeeper?: boolean
  }>(),
  {
    isGoalkeeper: false,
  },
)

const { t } = useI18n()

interface AxisData {
  key: keyof PlayerAttributes
  label: string
  value: number
}

const center = { x: 150, y: 140 }
const radius = 95

const axes = computed<AxisData[]>(() => {
  const keys: (keyof PlayerAttributes)[] = props.isGoalkeeper
    ? ['reflexes', 'defending', 'physical', 'speed', 'passing', 'technique']
    : ['passing', 'technique', 'finishing', 'physical', 'speed', 'defending']

  return keys.map((key) => ({
    key,
    label: t(`tacticsView.attributes.${key}`),
    value: props.attributes?.[key] ?? 50,
  }))
})

function axisVertex(index: number, scale = 1): { x: number; y: number } {
  const total = axes.value.length || 6
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2
  return {
    x: center.x + radius * scale * Math.cos(angle),
    y: center.y + radius * scale * Math.sin(angle),
  }
}

function ringPoints(scale: number): string {
  const total = axes.value.length || 6
  return Array.from({ length: total })
    .map((_, i) => {
      const v = axisVertex(i, scale)
      return `${v.x.toFixed(1)},${v.y.toFixed(1)}`
    })
    .join(' ')
}

const plottedPoints = computed(() => {
  return axes.value.map((axis, i) => {
    const valRatio = Math.max(0.1, Math.min(1, axis.value / 100))
    return axisVertex(i, valRatio)
  })
})

const polygonPoints = computed(() => {
  return plottedPoints.value.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
})

function labelPos(index: number): { x: number; y: number } {
  const v = axisVertex(index, 1.22)
  return {
    x: v.x,
    y: v.y + 4,
  }
}

function labelAnchor(index: number): 'middle' | 'start' | 'end' {
  const total = axes.value.length || 6
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2
  const cos = Math.cos(angle)
  if (Math.abs(cos) < 0.25) return 'middle'
  return cos > 0 ? 'start' : 'end'
}

function getAttributeColor(val: number): string {
  if (val >= 80) return 'var(--color-primary, #75ff9e)'
  if (val >= 65) return 'var(--color-secondary, #8dcdff)'
  if (val >= 50) return 'var(--color-tertiary-container, #ffbd45)'
  return 'var(--color-outline, #859585)'
}
</script>
