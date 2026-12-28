<template>
  <div class="flex flex-col gap-2.5">
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="(regionStates, region) in BRAZIL_REGIONS"
        :key="region"
        type="button"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
        :class="has(regionStates) ? ON : OFF"
        :aria-pressed="has(regionStates)"
        @click="toggle(regionStates)"
      >
        {{ t(`patchEditor.region.names.${region}`) }}
      </button>
    </div>
    <div class="flex flex-wrap gap-1">
      <button
        v-for="(name, state) in BRAZIL_STATES"
        :key="state"
        type="button"
        class="px-2 py-1 rounded-md text-[11px] font-data-mono cursor-pointer"
        :class="has([state]) ? ON : OFF"
        :aria-pressed="has([state])"
        :aria-label="name"
        :title="name"
        @click="toggle([state])"
      >
        {{ state }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { BRAZIL_REGIONS, BRAZIL_STATES } from '@/utils/brazilStates'

const ON = 'bg-primary text-on-primary'
const OFF = 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'

const states = defineModel<string[]>({ required: true })

const { t } = useI18n()

const has = (wanted: readonly string[]) => wanted.every((state) => states.value.includes(state))

/** Puts a whole region in, or takes it out when it already is. */
function toggle(chosen: readonly string[]) {
  const others = states.value.filter((state) => !chosen.includes(state))
  states.value = has(chosen) ? others : [...others, ...chosen]
}
</script>
