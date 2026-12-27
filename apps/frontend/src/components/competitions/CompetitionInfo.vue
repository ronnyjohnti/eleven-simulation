<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SectionPanel :title="t('competitions.info.rules')" icon="gavel">
      <dl class="flex flex-col text-sm">
        <div
          v-for="rule in rules"
          :key="rule.label"
          class="flex justify-between gap-4 py-2 border-b border-outline-variant/10 last:border-b-0"
        >
          <dt class="text-on-surface-variant">{{ rule.label }}</dt>
          <dd class="text-on-surface text-right">
            <span v-for="line in rule.lines" :key="line" class="block">{{ line }}</span>
          </dd>
        </div>
      </dl>
    </SectionPanel>

    <SectionPanel :title="t('competitions.info.champions')" icon="emoji_events">
      <p v-if="champions.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
        {{ t('competitions.info.noChampions') }}
      </p>
      <ul v-else class="flex flex-col text-sm">
        <li
          v-for="item in champions"
          :key="item.year"
          class="flex items-center gap-3 py-2 border-b border-outline-variant/10 last:border-b-0"
        >
          <span class="font-data-mono text-on-surface-variant w-12">{{ item.year }}</span>
          <ClubCrest :club="clubs[item.clubId]" :club-id="item.clubId" :size="24" />
          <RouterLink
            :to="{ name: 'club', params: { id: item.clubId } }"
            class="text-on-surface font-semibold hover:text-primary truncate"
          >
            {{ clubs[item.clubId]?.name ?? item.clubId }}
          </RouterLink>
        </li>
      </ul>
    </SectionPanel>

    <SectionPanel
      class="lg:col-span-2"
      :title="t('competitions.info.participants', { count: competition.clubIds.length })"
      icon="groups"
    >
      <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <li v-for="id in competition.clubIds" :key="id" class="min-w-0">
          <RouterLink
            :to="{ name: 'club', params: { id } }"
            class="flex items-center gap-2.5 p-2 rounded-lg text-sm text-on-surface hover:bg-surface-container-high"
            :class="{ 'bg-primary/10 font-semibold': id === ownClubId }"
          >
            <ClubCrest :club="clubs[id]" :club-id="id" :size="24" />
            <span class="truncate">{{ clubs[id]?.name ?? id }}</span>
          </RouterLink>
        </li>
      </ul>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, CupPhase } from '@eleven/shared-types'
import { baseCompetitionId, getDisciplineRules, phaseKind } from '@eleven/simulation-engine'
import type { StandingZones } from '@/composables/useCompetitionCenter'
import { competitionFormat } from '@/utils/competitionStats'
import { cupPhaseLabel } from '@/utils/gameText'
import ClubCrest from '@/components/app/ClubCrest.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { displayCurrency, formatAmount, formatMoney } from '@/utils/money'

const props = defineProps<{
  competition: Competition
  clubs: Record<string, Club>
  zones: StandingZones
  ownClubId: string
  champion: string | null
}>()

const { t } = useI18n()

const isCup = computed(() => props.competition.type === 'cup')

const disciplineLines = computed(() => {
  const { yellowCardBans, repeatEvery, clearYellowsAfterRound } = getDisciplineRules(
    props.competition.id,
    props.competition,
  )
  const [first] = yellowCardBans
  const isRegular = yellowCardBans.length === 1 && first && repeatEvery === first.yellowCards
  const lines = isRegular
    ? [t('competitions.info.banEvery', { yellows: first.yellowCards })]
    : yellowCardBans.map((ban) => {
        const params = { yellows: ban.yellowCards, count: ban.matches }
        return ban.untilRound
          ? t('competitions.info.banUntil', { ...params, round: ban.untilRound }, ban.matches)
          : t('competitions.info.ban', params, ban.matches)
      })
  for (const round of [clearYellowsAfterRound ?? []].flat()) {
    lines.push(t('competitions.info.clearYellows', { round }))
  }
  return lines
})

const phaseLabel = (round: number) => cupPhaseLabel(props.competition, round)

/** How a phase is played: its legs, or its groups and matchdays. */
function phaseWay({ kind, weeks, groups = 1, regional, draw }: CupPhase): string {
  if (kind === 'groups') {
    return t('competitions.info.groupPhase', { groups, matchdays: weeks.length }, groups)
  }
  if (kind === 'swiss') return t('competitions.info.singleTable', { matchdays: weeks.length })
  const legs = t(`competitions.info.${weeks.length === 2 ? 'twoLegs' : 'oneLeg'}`)
  if (draw === 'seeded') return `${legs}, ${t('competitions.info.seededDraw')}`
  return regional ? `${legs}, ${t('competitions.info.regionalDraw')}` : legs
}

const formatLines = computed(() => {
  const phases = props.competition.rules.cupPhases
  return phases
    ? phases.map((phase, index) => `${phaseLabel(index + 1)}: ${phaseWay(phase)}`)
    : [t(`competitions.info.${competitionFormat(props.competition)}`)]
})

const qualifyLines = computed(() =>
  (props.competition.rules.cupPhases ?? []).flatMap((phase, index) =>
    phaseKind(phase) === 'knockout'
      ? []
      : (phase.qualify ?? []).map(({ places, best, phase: target = index + 2 }) => {
          const [first, last] = places
          const params = { first, last, count: best ?? 0, phase: phaseLabel(target) }
          return t(`competitions.info.${best ? 'bestPlacesTo' : 'placesTo'}`, params)
        }),
  ),
)

/** Prizes are shown in the currency of the competition, with their worth for the club. */
function prizeText(amount: number): string {
  const { currency, exchangeRate } = props.competition.rules
  if (!currency || !exchangeRate) return formatMoney(amount)
  const text = formatAmount(amount, currency)
  return currency === displayCurrency.value
    ? text
    : `${text} (${formatMoney(amount / exchangeRate)})`
}

const prizeLines = computed(() => {
  const { cupPhases = [], prizes = {} } = props.competition.rules
  const phaseLines = cupPhases.flatMap(({ prize, winPrize, drawPrize }, index) => {
    const parts = [
      ...(prize ? [prizeText(prize)] : []),
      ...(winPrize ? [t('competitions.info.perWin', { value: prizeText(winPrize) })] : []),
      ...(drawPrize
        ? [t('competitions.info.perDraw', { value: prizeText(drawPrize) })]
        : []),
    ]
    return parts.length > 0 ? [`${phaseLabel(index + 1)}: ${parts.join(' + ')}`] : []
  })
  const titles = (['participation', 'runnerUp', 'champion'] as const).flatMap((key) =>
    prizes[key]
      ? [`${t(`competitions.info.prizeOf.${key}`)}: ${prizeText(prizes[key])}`]
      : [],
  )
  return [...phaseLines, ...titles]
})

const entryLines = computed(() => {
  const counts = new Map<number, number>()
  for (const phase of Object.values(props.competition.entryPhases ?? {})) {
    counts.set(phase, (counts.get(phase) ?? 0) + 1)
  }
  return [...counts]
    .sort(([a], [b]) => a - b)
    .map(([phase, count]) =>
      t('competitions.info.entry', { phase: phaseLabel(phase), count }, count),
    )
})

const rules = computed(() => {
  const { rules: own, clubIds } = props.competition
  const rule = (key: string, ...lines: string[]) => ({
    label: t(`competitions.info.${key}`),
    lines,
  })
  return [
    rule('format', ...formatLines.value),
    rule('clubs', String(clubIds.length)),
    ...(entryLines.value.length > 0 ? [rule('entries', ...entryLines.value)] : []),
    ...(qualifyLines.value.length > 0 ? [rule('qualification', ...qualifyLines.value)] : []),
    ...(prizeLines.value.length > 0 ? [rule('prizes', ...prizeLines.value)] : []),
    ...(isCup.value
      ? [rule('tiebreak', t('competitions.info.penalties'))]
      : [
          rule('win', t('competitions.points', { count: own.pointsForWin }, own.pointsForWin)),
          rule('tiebreak', t('competitions.info.leagueTiebreak')),
        ]),
    ...(['promotion', 'continental', 'relegation'] as const)
      .filter((zone) => props.zones[zone] > 0)
      .map((zone) => ({
        label: t(`competitions.zones.${zone}`),
        lines: [t('competitions.clubCount', { count: props.zones[zone] })],
      })),
    ...(own.foreignPlayerLimit === null
      ? []
      : [rule('foreigners', String(own.foreignPlayerLimit))]),
    rule('suspensions', ...disciplineLines.value),
  ]
})

const champions = computed(() => {
  const base = baseCompetitionId(props.competition.id)
  const byYear = new Map<string, string>()
  for (const club of Object.values(props.clubs)) {
    for (const trophy of club.trophies ?? []) {
      if (trophy.competitionId && baseCompetitionId(trophy.competitionId) === base) {
        byYear.set(String(trophy.year), club.id)
      }
    }
  }
  if (props.champion) byYear.set(props.competition.seasonId, props.champion)
  return [...byYear]
    .map(([year, clubId]) => ({ year, clubId }))
    .sort((a, b) => b.year.localeCompare(a.year))
})
</script>
