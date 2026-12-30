<template>
  <fieldset class="flex flex-col gap-1.5 min-w-0">
    <legend class="mb-1.5 text-xs text-on-surface-variant">
      {{ t('transfers.playerTerms.until') }}
    </legend>
    <div class="grid grid-cols-2 gap-2">
      <select v-model.number="month" :aria-label="t('transfers.playerTerms.month')" :class="FIELD">
        <option v-for="item in months" :key="item" :value="item">{{ monthName(item) }}</option>
      </select>
      <select v-model.number="year" :aria-label="t('transfers.playerTerms.year')" :class="FIELD">
        <option v-for="item in years" :key="item" :value="item">{{ item }}</option>
      </select>
    </div>
    <span class="text-[11px] text-on-surface-variant">{{ duration }}</span>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { contractEnds, monthsBetween } from '@/utils/contractDates'
import { formatDatePart } from '@/utils/formatters'

const FIELD =
  'w-full min-w-0 bg-surface-container-high border border-outline-variant/40 rounded-lg px-2.5 py-2 text-sm text-on-surface capitalize focus:border-primary focus:outline-none'

/** Chooses the month in which a contract ends. */
const props = defineProps<{
  /** The day in which it begins. */
  start: string
}>()
const until = defineModel<string>({ required: true })

const { t, locale } = useI18n()

const ends = computed(() => contractEnds(props.start))
const yearOf = (date: string) => Number(date.slice(0, 4))
const monthOf = (date: string) => Number(date.slice(5, 7))
const years = computed(() => [...new Set(ends.value.map(yearOf))])
const monthsOf = (year: number) => ends.value.filter((end) => yearOf(end) === year).map(monthOf)
const months = computed(() => monthsOf(yearOf(until.value)))
const monthName = (item: number) =>
  formatDatePart(`2000-${String(item).padStart(2, '0')}-01`, locale.value, { month: 'long' })

function choose(chosenYear: number, chosenMonth: number) {
  const options = monthsOf(chosenYear)
  // The first and the last year do not have every month
  const allowed = Math.min(Math.max(chosenMonth, options[0]!), options.at(-1)!)
  until.value = ends.value.find((end) => yearOf(end) === chosenYear && monthOf(end) === allowed)!
}
const month = computed({
  get: () => monthOf(until.value),
  set: (value) => choose(yearOf(until.value), value),
})
const year = computed({
  get: () => yearOf(until.value),
  set: (value) => choose(value, monthOf(until.value)),
})

const duration = computed(() => {
  const total = monthsBetween(props.start, until.value)
  const [wholeYears, rest] = [Math.floor(total / 12), total % 12]
  return [
    ...(wholeYears > 0 ? [t('transfers.negotiation.years', { count: wholeYears }, wholeYears)] : []),
    ...(rest > 0 ? [t('transfers.playerTerms.months', { count: rest }, rest)] : []),
  ].join(t('transfers.playerTerms.and'))
})
</script>
