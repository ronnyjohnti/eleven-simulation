<template>
  <div class="flex flex-col gap-4">
    <section :class="PANEL">
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-on-surface">{{ t('inbox.loanReport.performance') }}</h3>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-bold" :class="performanceClass">
          {{ t(`inbox.loanReport.performances.${report.performance}.label`) }}
        </span>
      </header>
      <p class="text-sm text-on-surface-variant">
        {{ t(`inbox.loanReport.performances.${report.performance}.text`) }}
      </p>
      <dl class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div v-for="stat in stats" :key="stat.label" class="flex flex-col gap-0.5 min-w-0">
          <dt class="text-xs text-on-surface-variant">{{ stat.label }}</dt>
          <dd class="font-data-mono text-lg font-bold text-on-surface">{{ stat.value }}</dd>
        </div>
      </dl>
      <p v-if="defending" class="text-sm text-on-surface-variant">
        <strong class="text-on-surface">{{ t('inbox.loanReport.defending') }}:</strong>
        {{ defending }}
      </p>
    </section>

    <div class="grid md:grid-cols-2 gap-4">
      <section :class="PANEL">
        <h3 class="text-sm font-bold text-on-surface">{{ t('inbox.loanReport.roleThere') }}</h3>
        <RouterLink
          :to="{ name: 'club', params: { id: report.clubId } }"
          class="flex items-center gap-2 text-sm text-on-surface hover:text-primary min-w-0"
        >
          <ClubCrest :club="clubsMap[report.clubId]" :club-id="report.clubId" :size="22" />
          <span class="truncate">{{ clubsMap[report.clubId]?.name ?? report.clubId }}</span>
        </RouterLink>
        <strong class="text-base text-on-surface">
          {{ t(`inbox.loanReport.rolesThere.${report.roleThere}.label`) }}
        </strong>
        <p class="text-sm text-on-surface-variant">
          {{ t(`inbox.loanReport.rolesThere.${report.roleThere}.text`) }}
        </p>
        <div v-if="report.clubMatches" class="flex flex-col gap-1 text-xs mt-auto">
          <span class="flex justify-between gap-2 text-on-surface-variant">
            {{ t('inbox.loanReport.startShare') }}
            <strong class="font-data-mono text-on-surface">{{ startShare }}%</strong>
          </span>
          <MeterBar :value="startShare" :max="100" />
        </div>
      </section>

      <section :class="PANEL">
        <h3 class="text-sm font-bold text-on-surface">{{ t('inbox.loanReport.roleHere') }}</h3>
        <span class="text-sm text-on-surface-variant">
          {{ t('inbox.loanReport.rank', { rank: report.rank, size: report.groupSize }) }}
        </span>
        <strong class="text-base text-on-surface">
          {{ t(`inbox.loanReport.rolesHere.${report.roleHere}.label`) }}
        </strong>
        <p class="text-sm text-on-surface-variant">
          {{ t(`inbox.loanReport.rolesHere.${report.roleHere}.text`) }}
        </p>
        <p v-if="report.rivals.length" class="text-xs text-on-surface-variant mt-auto">
          {{ t('inbox.loanReport.rivals') }}
          <template v-for="(rival, index) in report.rivals" :key="rival.id">
            <template v-if="index">, </template>
            <RouterLink
              :to="entityRoute(rival)"
              class="font-semibold text-on-surface hover:text-primary"
              >{{ rival.name }}</RouterLink
            >
          </template>
        </p>
      </section>
    </div>

    <section class="flex items-start gap-3 p-4 rounded-xl bg-primary/5 border border-primary/30">
      <span class="material-symbols-outlined text-[22px] text-primary">lightbulb</span>
      <div class="flex flex-col gap-1">
        <h3 class="text-sm font-bold text-primary">{{ t('inbox.loanReport.advice') }}</h3>
        <p class="text-sm text-on-surface">
          {{ t(`inbox.loanReport.rolesHere.${report.roleHere}.advice`) }}
        </p>
      </div>
    </section>

    <InboxSubjects :subjects="player" :clubs-map="clubsMap" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, LoanPerformance, LoanReport, LocalizedEntity } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import { defendingText } from '@/utils/defending'
import { formatGameDate } from '@/utils/gameText'
import { TONE_CLASSES, entityRoute, type InboxTone } from '@/utils/inboxMessages'
import InboxSubjects from './InboxSubjects.vue'

const PANEL =
  'flex flex-col gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/15 min-w-0'
const TONES: Record<LoanPerformance, InboxTone> = {
  excellent: 'primary',
  good: 'primary',
  regular: 'secondary',
  poor: 'error',
  tooFew: 'tertiary',
  unused: 'tertiary',
}

/** How a player did on loan, what he was there and what he may be in the squad now. */
const props = defineProps<{
  report: LoanReport
  clubsMap: Record<string, Club>
  subjects: LocalizedEntity[]
}>()

const { t } = useI18n()

const player = computed(() => props.subjects.filter(({ entity }) => entity === 'player'))
const performanceClass = computed(() => TONE_CLASSES[TONES[props.report.performance]])
const startShare = computed(() =>
  Math.round((props.report.starts / Math.max(1, props.report.clubMatches)) * 100),
)
const defending = computed(() => defendingText(props.report.defending))
const stats = computed(() => {
  const { report } = props
  const label = (name: string) => t(`inbox.loanReport.stats.${name}`)
  const { abilityAtStart: before, ability } = report
  return [
    { label: label('matches'), value: `${report.appearances}/${report.clubMatches}` },
    { label: label('starts'), value: report.starts },
    { label: label('minutes'), value: report.minutes },
    { label: label('rating'), value: report.averageRating?.toFixed(1) ?? '—' },
    { label: label('goals'), value: report.goals },
    { label: label('assists'), value: report.assists },
    {
      label: label('cards'),
      value: `${report.yellowCards} / ${report.redCards}`,
    },
    {
      label: label('ability'),
      value: before === undefined ? ability : `${before} → ${ability}`,
    },
    ...(report.startedAt
      ? [{ label: label('since'), value: formatGameDate(report.startedAt) }]
      : []),
  ]
})
</script>
