<template>
  <p v-if="points.length < 2" class="py-10 text-center text-xs text-on-surface-variant">
    {{ t('finances.chart.empty') }}
  </p>
  <figure
    v-else
    class="flex flex-col gap-1.5 rounded focus-visible:outline-2 outline-secondary"
    tabindex="0"
    role="img"
    :aria-label="summary"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
    @blur="active = null"
  >
    <div class="flex gap-2 h-48">
      <div class="relative w-16 shrink-0 text-[10px] font-data-mono text-on-surface-variant">
        <span
          v-for="tick in ticks"
          :key="tick"
          class="absolute right-0 translate-y-1/2 whitespace-nowrap"
          :style="{ bottom: `${heightOf(tick)}%` }"
        >
          {{ tickLabel(tick) }}
        </span>
      </div>
      <div
        ref="plot"
        class="relative flex-1 min-w-0 mr-2"
        @pointermove="follow"
        @pointerdown="follow"
        @pointerleave="active = null"
      >
        <span
          v-for="tick in ticks"
          :key="tick"
          class="absolute inset-x-0 border-t"
          :class="tick === 0 ? 'border-outline' : 'border-outline-variant/40'"
          :style="{ bottom: `${heightOf(tick)}%` }"
        />
        <svg
          class="absolute inset-0 w-full h-full overflow-visible text-secondary"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path :d="`${line} L100,100 L0,100 Z`" fill="currentColor" opacity="0.1" />
          <path
            :d="line"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <span
          v-if="active !== null"
          class="absolute inset-y-0 border-l border-outline"
          :style="{ left: `${leftOf(active)}%` }"
        />
        <span
          class="absolute w-2.5 h-2.5 rounded-full bg-secondary ring-2 ring-surface-container-low -translate-x-1/2 translate-y-1/2"
          :style="{
            left: `${leftOf(shown)}%`,
            bottom: `${heightOf(shownAmount(points[shown]!.balance))}%`,
          }"
        />
        <div
          v-if="active !== null"
          class="absolute top-0 z-10 px-2.5 py-1.5 rounded-lg bg-surface-container-highest shadow-md text-[11px] text-on-surface-variant whitespace-nowrap pointer-events-none"
          :class="leftOf(active) > 50 ? '-translate-x-full -ml-2' : 'ml-2'"
          :style="{ left: `${leftOf(active)}%` }"
        >
          <strong class="block font-data-mono text-sm text-on-surface">
            {{ formatMoney(points[active]!.balance) }}
          </strong>
          {{ formatGameDate(points[active]!.date) }}
        </div>
      </div>
    </div>
    <figcaption
      class="flex justify-between pl-18 pr-2 text-[10px] font-data-mono text-on-surface-variant"
    >
      <span>{{ formatGameDate(points[0]!.date) }}</span>
      <span>{{ formatGameDate(points.at(-1)!.date) }}</span>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { axisTicks, type BalancePoint } from '@/utils/finances'
import { formatGameDate } from '@/utils/gameText'
import { currencySymbol, displayCurrency, formatAmount, formatMoney, fromEuros } from '@/utils/money'

const props = defineProps<{ points: BalancePoint[] }>()

const { t } = useI18n()
const plot = ref<HTMLElement | null>(null)
const active = ref<number | null>(null)
const shown = computed(() => Math.min(active.value ?? Infinity, props.points.length - 1))

const ticks = computed(() => {
  // Round amounts in the currency on the screen
  const values = props.points.map((point) => shownAmount(point.balance))
  return axisTicks(Math.min(...values), Math.max(...values))
})

/** One decimal is not enough to tell the ticks of a small range apart. */
function tickLabel(tick: number): string {
  const step = ticks.value[1]! - ticks.value[0]!
  const currency = displayCurrency.value
  const needsTwoDigits = Math.abs(tick) >= 1_000_000 && Math.abs(tick) < 1e9 && step < 100_000
  if (!needsTwoDigits) return formatAmount(tick, currency)
  const millions = (Math.abs(tick) / 1_000_000).toFixed(2)
  return `${tick < 0 ? '-' : ''}${currencySymbol(currency)} ${millions}M`
}

const shownAmount = (euros: number) => fromEuros(euros, displayCurrency.value)

function heightOf(balance: number): number {
  const [first, last] = [ticks.value[0]!, ticks.value.at(-1)!]
  return ((balance - first) / (last - first)) * 100
}

const times = computed(() => props.points.map((point) => Date.parse(point.date)))
function leftOf(index: number): number {
  const [first, last] = [times.value[0]!, times.value.at(-1)!]
  return ((times.value[index]! - first) / (last - first)) * 100
}

const line = computed(() =>
  props.points
    .map((point, i) => `${i ? 'L' : 'M'}${leftOf(i).toFixed(2)},${(100 - heightOf(shownAmount(point.balance))).toFixed(2)}`)
    .join(' '),
)

const summary = computed(() => {
  const { date, balance } = props.points[shown.value]!
  return `${t('finances.chart.balance')}: ${formatGameDate(date)}, ${formatMoney(balance)}`
})

function follow(event: PointerEvent) {
  const box = plot.value!.getBoundingClientRect()
  const left = ((event.clientX - box.left) / box.width) * 100
  const distances = props.points.map((_, index) => Math.abs(leftOf(index) - left))
  active.value = distances.indexOf(Math.min(...distances))
}

function move(step: number) {
  active.value = Math.max(0, Math.min(props.points.length - 1, shown.value + step))
}
</script>
