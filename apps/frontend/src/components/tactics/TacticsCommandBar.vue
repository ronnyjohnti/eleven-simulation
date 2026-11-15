<template>
  <section
    class="w-full bg-surface-container-low rounded-2xl px-4 lg:px-6 py-4 shadow-md border border-outline-variant/15"
    @click.stop
  >
    <div class="flex flex-wrap items-center justify-between gap-4">
      <!-- Left: Active Tactic Title (Clickable Collapsible) + Quick Slots -->
      <div class="flex flex-wrap items-center gap-3 min-w-0">
        <button
          type="button"
          class="flex items-center gap-3 bg-surface-container-lowest hover:bg-surface-container px-4 py-2 rounded-xl border transition-colors cursor-pointer text-left"
          :class="isMetaOpen ? 'border-primary/45' : 'border-outline-variant/15'"
          :aria-expanded="isMetaOpen"
          @click="isMetaOpen = !isMetaOpen"
        >
          <div class="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center text-primary shrink-0">
            <span class="material-symbols-outlined text-[19px]">sports</span>
          </div>
          <div class="flex flex-col min-w-0">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">
              Tática Primária Ativa
            </span>
            <div class="flex items-center gap-1.5">
              <span class="font-headline-sm text-sm lg:text-base text-on-surface truncate">
                {{ formation }} {{ styleLabel }}
              </span>
              <span class="material-symbols-outlined text-primary text-[17px]">check_circle</span>
            </div>
          </div>
          <span
            class="material-symbols-outlined text-[18px] text-on-surface-variant ml-1 transition-transform duration-200"
            :class="isMetaOpen ? 'rotate-180 text-primary' : ''"
          >
            expand_more
          </span>
        </button>

        <!-- Quick Switcher Slots -->
        <div class="flex items-center gap-1 bg-surface-container-lowest p-1 rounded-xl border border-outline-variant/15">
          <button
            v-for="fmt in formations"
            :key="fmt"
            type="button"
            class="px-2.5 py-1.5 rounded-lg font-data-mono text-xs font-bold transition-all cursor-pointer"
            :class="
              formation === fmt
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            "
            @click="$emit('select-formation', fmt)"
          >
            {{ fmt }}
          </button>
        </div>
      </div>

      <!-- Center: Tactical Telemetry -->
      <div class="hidden 2xl:flex items-center gap-3">
        <!-- Average OVR -->
        <div class="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
          <div class="relative w-8 h-8 flex items-center justify-center shrink-0">
            <svg class="w-8 h-8 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#303542" stroke-width="3.5" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="#75ff9e"
                stroke-width="3.5"
                stroke-linecap="round"
                :stroke-dasharray="`${Math.min(100, avgOverall)}, 100`"
              />
            </svg>
            <span class="absolute font-data-mono text-[10px] font-bold text-primary">{{ avgOverall }}</span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">Força XI</span>
            <span class="font-headline-sm text-xs text-on-surface">{{ lineupCount }}/11 Titulares</span>
          </div>
        </div>

        <!-- Physical Condition -->
        <div class="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
          <div class="relative w-8 h-8 flex items-center justify-center shrink-0">
            <svg class="w-8 h-8 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#303542" stroke-width="3.5" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="#8dcdff"
                stroke-width="3.5"
                stroke-linecap="round"
                :stroke-dasharray="`${Math.min(100, avgFitness)}, 100`"
              />
            </svg>
            <span class="absolute font-data-mono text-[10px] font-bold text-secondary">{{ avgFitness }}%</span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">Energia XI</span>
            <span class="font-headline-sm text-xs text-secondary">{{ fitnessStatus }}</span>
          </div>
        </div>
      </div>

      <!-- Right: Action Triggers -->
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="loading"
          class="px-3 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface font-label-md text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          title="Limpar todas as posições"
          @click="$emit('clear')"
        >
          <span class="material-symbols-outlined text-[16px]">restart_alt</span>
          <span>Limpar</span>
        </button>

        <button
          type="button"
          :disabled="loading"
          class="px-3.5 py-2 rounded-xl bg-surface-container-highest hover:bg-surface-bright text-secondary font-label-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          @click="$emit('auto-pick')"
        >
          <span class="material-symbols-outlined text-[16px]">bolt</span>
          <span>Auto-Escalar</span>
        </button>

        <button
          type="button"
          :disabled="loading"
          class="glow-action-btn px-4 lg:px-5 py-2 rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-headline-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          @click="$emit('save')"
        >
          <span class="material-symbols-outlined text-[17px]">done_all</span>
          <span>Confirmar Escalação</span>
        </button>
      </div>
    </div>

    <!-- Collapsible Esquema Estrutural & Mentalidade -->
    <div
      v-if="isMetaOpen"
      class="mt-4 pt-4 border-t border-outline-variant/15 grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      <!-- Esquema Estrutural -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-label-xs text-[11px] text-outline uppercase tracking-wider">
            Esquema Estrutural
          </span>
          <span class="font-label-xs text-[11px] text-primary font-semibold">
            {{ formation }}
          </span>
        </div>
        <select
          :value="formation"
          aria-label="Formação"
          class="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest text-on-surface border border-outline-variant/25 font-headline-sm text-sm focus:outline-none focus:border-primary"
          @change="$emit('select-formation', ($event.target as HTMLSelectElement).value as TacticalSetup['formation'])"
        >
          <option v-for="fmt in formations" :key="fmt" :value="fmt">
            {{ fmt }} — {{ formationSubtitle(fmt) }}
          </option>
        </select>
      </div>

      <!-- Mentalidade da Equipe -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-label-xs text-[11px] text-outline uppercase tracking-wider">
            Mentalidade da Equipe
          </span>
          <span class="px-2 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[10px] font-bold uppercase">
            {{ styleLabel }}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-2 bg-surface-container-lowest p-1 rounded-xl border border-outline-variant/15">
          <button
            v-for="opt in styleOptions"
            :key="opt.value"
            type="button"
            class="py-2 px-2 rounded-lg font-label-md text-xs font-semibold transition-all cursor-pointer"
            :class="
              styleValue === opt.value
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            "
            @click="$emit('select-style', opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="statusMessage"
      role="status"
      class="mt-3 px-3.5 py-2 rounded-lg bg-primary/10 border border-primary/25 text-primary font-label-md text-xs flex items-center gap-2"
    >
      <span class="material-symbols-outlined text-[16px]">info</span>
      <span>{{ statusMessage }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TacticalSetup } from '@eleven/shared-types'

interface Props {
  formation: TacticalSetup['formation']
  formations: TacticalSetup['formation'][]
  styleValue: TacticalSetup['style']
  lineupCount: number
  avgOverall: number
  avgFitness: number
  loading?: boolean
  statusMessage?: string
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  statusMessage: '',
})

defineEmits<{
  (e: 'select-formation', formation: TacticalSetup['formation']): void
  (e: 'select-style', style: TacticalSetup['style']): void
  (e: 'auto-pick'): void
  (e: 'clear'): void
  (e: 'save'): void
}>()

const isMetaOpen = ref(false)

const styleOptions: Array<{ value: TacticalSetup['style']; label: string }> = [
  { value: 'defensive', label: 'Defensiva' },
  { value: 'balanced', label: 'Equilibrada' },
  { value: 'offensive', label: 'Ofensiva' },
]

const styleLabel = computed(
  () => styleOptions.find((o) => o.value === props.styleValue)?.label ?? 'Equilibrada',
)

const fitnessStatus = computed(() => {
  if (props.avgFitness >= 85) return 'Excelente'
  if (props.avgFitness >= 70) return 'Estável'
  return 'Desgastado'
})

function formationSubtitle(fmt: TacticalSetup['formation']): string {
  switch (fmt) {
    case '4-3-3':
      return 'Amplitude & Pressão'
    case '4-4-2':
      return 'Clássico Equilibrado'
    case '3-5-2':
      return 'Superioridade no Meio'
    case '5-4-1':
      return 'Solidez Defensiva'
    default:
      return 'Padrão'
  }
}
</script>
