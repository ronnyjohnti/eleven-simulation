<template>
  <section class="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="hero-match">
    <!-- Main Match Banner (8 cols) -->
    <div
      class="lg:col-span-8 bg-surface-container-lowest rounded-xl p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between shadow-lg border border-outline-variant/15"
    >
      <div
        class="absolute -right-24 -top-24 w-72 h-72 bg-primary/5 rounded-full blur-3xl pointer-events-none"
      />

      <template v-if="match">
        <!-- Top Meta Row -->
        <div class="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-outline-variant/15">
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary bg-secondary font-label-xs text-[11px] font-semibold uppercase tracking-wider"
            >
              {{ competitionName || 'Competição' }}
            </span>
            <span class="font-label-xs text-xs text-outline">•</span>
            <span class="font-label-md text-xs text-on-surface-variant">
              Rodada {{ match.round ?? 1 }}
            </span>
            <span class="font-label-xs text-xs text-outline">•</span>
            <span class="font-data-mono text-xs text-on-surface-variant capitalize">
              {{ kickoffLabel }}
            </span>
          </div>
          <div class="flex items-center gap-3 text-on-surface-variant font-label-xs text-xs">
            <span class="flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px] text-primary">stadium</span>
              {{ stadiumName }}
            </span>
          </div>
        </div>

        <!-- Club Duel Centerpiece -->
        <div class="py-5 flex flex-col sm:flex-row items-center justify-between gap-5">
          <!-- Home Club -->
          <RouterLink
            v-if="homeClub"
            :to="{ name: 'club', params: { id: homeClub.id } }"
            class="flex items-center gap-4 flex-1 w-full sm:w-auto justify-center sm:justify-start group"
          >
            <div class="relative shrink-0">
              <ClubCrest :club="homeClub" :club-id="homeClub.id" :size="64" />
              <span
                v-if="homeClub.id === playerClubId"
                class="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded bg-primary text-on-primary font-label-xs text-[9px] font-bold uppercase"
              >
                Você
              </span>
            </div>
            <div class="flex flex-col min-w-0">
              <span
                class="font-headline-md text-lg lg:text-xl text-on-surface group-hover:text-primary transition-colors truncate"
              >
                {{ homeClub.name }}
              </span>
              <span class="font-label-xs text-xs text-on-surface-variant">
                {{ homeRankLabel }} • Mandante
              </span>
              <div v-if="homeForm.length" class="flex items-center gap-1 mt-1.5">
                <span
                  v-for="(res, i) in homeForm"
                  :key="i"
                  class="w-4 h-4 rounded-sm font-label-xs text-[9px] flex items-center justify-center font-bold"
                  :class="formBadgeClass(res)"
                >
                  {{ res }}
                </span>
              </div>
            </div>
          </RouterLink>

          <!-- VS & Countdown -->
          <div class="flex flex-col items-center px-3 shrink-0">
            <div class="font-display-lg text-2xl lg:text-3xl font-bold text-outline tracking-tight">
              VS
            </div>
            <span
              class="mt-1 px-2.5 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary-container font-data-mono text-[11px] font-bold"
            >
              {{ countdownLabel }}
            </span>
          </div>

          <!-- Away Club -->
          <RouterLink
            v-if="awayClub"
            :to="{ name: 'club', params: { id: awayClub.id } }"
            class="flex items-center gap-4 flex-1 w-full sm:w-auto justify-center sm:justify-end sm:flex-row-reverse text-center sm:text-right group"
          >
            <div class="relative shrink-0">
              <ClubCrest :club="awayClub" :club-id="awayClub.id" :size="64" />
              <span
                v-if="awayClub.id === playerClubId"
                class="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded bg-primary text-on-primary font-label-xs text-[9px] font-bold uppercase"
              >
                Você
              </span>
            </div>
            <div class="flex flex-col min-w-0 sm:items-end">
              <span
                class="font-headline-md text-lg lg:text-xl text-on-surface group-hover:text-secondary transition-colors truncate"
              >
                {{ awayClub.name }}
              </span>
              <span class="font-label-xs text-xs text-on-surface-variant">
                {{ awayRankLabel }} • Visitante
              </span>
              <div v-if="awayForm.length" class="flex items-center gap-1 mt-1.5">
                <span
                  v-for="(res, i) in awayForm"
                  :key="i"
                  class="w-4 h-4 rounded-sm font-label-xs text-[9px] flex items-center justify-center font-bold"
                  :class="formBadgeClass(res)"
                >
                  {{ res }}
                </span>
              </div>
            </div>
          </RouterLink>
        </div>

        <!-- Win Probability Analytical Bar -->
        <div class="pt-3 space-y-2">
          <div class="flex items-center justify-between font-label-xs text-[11px]">
            <span class="text-primary font-semibold">
              Vitória {{ homeClub?.shortName || 'Casa' }}: {{ probabilities.home }}%
            </span>
            <span class="text-on-surface-variant">Empate: {{ probabilities.draw }}%</span>
            <span class="text-secondary font-semibold">
              Vitória {{ awayClub?.shortName || 'Fora' }}: {{ probabilities.away }}%
            </span>
          </div>
          <div
            class="h-2 w-full rounded-full overflow-hidden win-prob-bar"
            :style="{
              '--home-pct': `${probabilities.home}%`,
              '--draw-end': `${probabilities.home + probabilities.draw}%`,
            }"
          />
        </div>
      </template>

      <div v-else class="py-10 flex flex-col items-center justify-center text-center gap-2">
        <span class="material-symbols-outlined text-4xl text-outline">event_available</span>
        <p class="font-headline-sm text-base text-on-surface">Nenhuma partida agendada</p>
        <p class="font-body-sm text-xs text-on-surface-variant">
          Avance o calendário ou confira a tabela de competições.
        </p>
      </div>
    </div>

    <!-- Pre-Match Briefing / Coletiva Pré-Jogo (4 cols) -->
    <div
      class="lg:col-span-4 bg-surface-container rounded-xl p-5 lg:p-6 flex flex-col justify-between border border-outline-variant/15"
    >
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[20px]">record_voice_over</span>
            <span class="font-label-xs text-[11px] uppercase tracking-wider text-primary font-bold">
              {{ pressMessage ? 'Coletiva & Imprensa' : 'Análise Pré-Jogo' }}
            </span>
          </div>
          <span
            v-if="pressMessage && !pressMessage.read"
            class="px-2 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[10px] font-bold"
          >
            NOVA
          </span>
        </div>

        <h3 class="font-headline-sm text-base lg:text-lg text-on-surface leading-snug">
          {{ briefingTitle }}
        </h3>
        <p class="font-body-sm text-xs lg:text-sm text-on-surface-variant line-clamp-3">
          {{ briefingText }}
        </p>
      </div>

      <div class="pt-4 mt-4 border-t border-outline-variant/15 flex items-center gap-2.5">
        <button
          v-if="pressMessage"
          type="button"
          class="flex-1 py-2.5 px-3 rounded-lg bg-surface-container-highest hover:bg-surface-bright text-on-surface font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          @click="$emit('open-press', pressMessage)"
        >
          <span class="material-symbols-outlined text-[16px]">mic</span>
          Atender Imprensa
        </button>
        <RouterLink
          :to="{ name: 'tactics' }"
          class="flex-1 py-2.5 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/25 font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
        >
          <span class="material-symbols-outlined text-[16px]">schema</span>
          Ajustar Plano
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { Club, InboxMessage, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'


interface Props {
  match: Match | null
  homeClub: Club | null
  awayClub: Club | null
  playerClubId?: string | null
  competitionName?: string
  homeRank?: number | null
  homePoints?: number | null
  awayRank?: number | null
  awayPoints?: number | null
  homeForm?: Array<'V' | 'E' | 'D'>
  awayForm?: Array<'V' | 'E' | 'D'>
  pressMessage?: InboxMessage | null
  currentDate?: string
}

const props = withDefaults(defineProps<Props>(), {
  homeForm: () => [],
  awayForm: () => [],
  pressMessage: null,
})

console.log(props.homeForm, props.awayForm, props.currentDate)

defineEmits<{
  (e: 'open-press', msg: InboxMessage): void
}>()

const stadiumName = computed(() => props.homeClub?.stadium?.name ?? 'Estádio Principal')

const kickoffLabel = computed(() => {
  if (!props.match) return ''
  const d = new Date(props.match.date)
  if (Number.isNaN(d.getTime())) return props.match.date
  return d.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
})

const countdownLabel = computed(() => {
  if (!props.match || !props.currentDate) return 'EM BREVE'
  const diffMs = new Date(props.match.date).getTime() - new Date(props.currentDate).getTime()
  const days = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
  if (days === 0) return 'HOJE'
  if (days === 1) return 'AMANHÃ'
  return `EM ${days} DIAS`
})

const homeRankLabel = computed(() => {
  if (!props.homeRank) return 'Liga'
  return `${props.homeRank}º Lugar (${props.homePoints ?? 0} pts)`
})

const awayRankLabel = computed(() => {
  if (!props.awayRank) return 'Liga'
  return `${props.awayRank}º Lugar (${props.awayPoints ?? 0} pts)`
})

const probabilities = computed(() => {
  const homeRep = (props.homeClub?.reputation ?? 65) + 4 // slight home advantage
  const awayRep = props.awayClub?.reputation ?? 65
  const diff = homeRep - awayRep
  const draw = Math.max(18, Math.min(30, 26 - Math.round(Math.abs(diff) * 0.4)))
  const remaining = 100 - draw
  const homeShare = Math.max(20, Math.min(80, 50 + diff * 1.8))
  const home = Math.round((remaining * homeShare) / 100)
  const away = 100 - draw - home
  return { home, draw, away }
})

const briefingTitle = computed(() => {
  if (props.pressMessage) return props.pressMessage.title
  if (props.match && props.homeClub && props.awayClub) {
    const opp = props.homeClub.id === props.playerClubId ? props.awayClub : props.homeClub
    return `Preparação tática para encarar o ${opp.shortName || opp.name}`
  }
  return 'Relatório da Comissão Técnica'
})

const briefingText = computed(() => {
  if (props.pressMessage) {
    return props.pressMessage.subtitle || props.pressMessage.body || ''
  }
  if (props.match) {
    return 'Analise a condição física dos titulares, ajuste a estratégia de marcação e confirme os 11 iniciais antes de avançar a semana.'
  }
  return 'Use o período sem jogos para recuperar a energia do elenco e avaliar alvos no mercado.'
})

function formBadgeClass(res: 'V' | 'E' | 'D'): string {
  if (res === 'V') return 'bg-primary text-on-primary'
  if (res === 'E') return 'bg-surface-variant text-on-surface'
  return 'bg-error/25 text-error border border-error/40'
}
</script>
