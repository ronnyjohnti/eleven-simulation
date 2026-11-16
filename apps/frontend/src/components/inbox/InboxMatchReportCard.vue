<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <div class="bg-surface-container rounded-xl p-5 border border-outline-variant/15 flex flex-col gap-4">
      <div class="flex items-center justify-between border-b border-outline-variant/15 pb-3">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-primary text-[20px]">sports_soccer</span>
          <span class="font-headline-sm text-sm text-on-surface font-bold">
            {{ t('inbox.matchReport.title') }}
          </span>
        </div>
        <span class="font-label-xs text-xs text-secondary font-data-mono">
          {{ competitionName || t('inbox.categories.match') }}
        </span>
      </div>

      <!-- Scoreboard Display with Clickable Club Links -->
      <div class="flex items-center justify-around py-3 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
        <!-- Home Club -->
        <div class="flex flex-col items-center gap-1.5 min-w-[100px]">
          <RouterLink
            v-if="homeClub"
            :to="{ name: 'club', params: { id: homeClub.id } }"
            class="font-headline-sm text-base text-on-surface hover:text-primary hover:underline font-bold transition-colors text-center flex items-center gap-1.5"
          >
            <ClubCrest :club-id="homeClub.id" :size="24" />
            <span>{{ homeClub.name }}</span>
          </RouterLink>
          <span v-else class="font-headline-sm text-base text-on-surface font-bold text-center">
            {{ homeClubName }}
          </span>
          <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">
            {{ t('dashboard.nextMatch.home') }}
          </span>
        </div>

        <!-- Score -->
        <div class="flex items-center gap-3">
          <span class="font-display-md text-3xl font-bold font-data-mono text-on-surface">
            {{ homeGoals }}
          </span>
          <span class="text-outline text-lg font-bold">:</span>
          <span class="font-display-md text-3xl font-bold font-data-mono text-primary">
            {{ awayGoals }}
          </span>
        </div>

        <!-- Away Club -->
        <div class="flex flex-col items-center gap-1.5 min-w-[100px]">
          <RouterLink
            v-if="awayClub"
            :to="{ name: 'club', params: { id: awayClub.id } }"
            class="font-headline-sm text-base text-on-surface hover:text-primary hover:underline font-bold transition-colors text-center flex items-center gap-1.5"
          >
            <ClubCrest :club-id="awayClub.id" :size="24" />
            <span>{{ awayClub.name }}</span>
          </RouterLink>
          <span v-else class="font-headline-sm text-base text-on-surface font-bold text-center">
            {{ awayClubName }}
          </span>
          <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">
            {{ t('dashboard.nextMatch.away') }}
          </span>
        </div>
      </div>

      <!-- Real Actions Summary (Ações da Partida com nome da ação) -->
      <div class="flex flex-col gap-2 bg-surface-container-low p-3.5 rounded-lg border border-outline-variant/10">
        <div class="flex items-center justify-between">
          <span class="font-label-xs text-[10px] uppercase tracking-wider text-outline font-bold">
            {{ t('inbox.matchReport.actions') }}
          </span>
          <span class="font-data-mono text-[10px] text-outline">
            ({{ realKeyActions.length }})
          </span>
        </div>

        <div v-if="realKeyActions.length > 0" class="flex flex-col gap-1.5 text-xs">
          <div
            v-for="(ev, idx) in realKeyActions"
            :key="idx"
            class="flex items-center justify-between gap-2 text-on-surface-variant font-body-sm py-1 border-b border-outline-variant/5 last:border-none"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-data-mono text-primary font-semibold shrink-0">{{ ev.minute }}'</span>
              <span
                class="px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 uppercase"
                :class="ev.badgeClass"
              >
                {{ ev.actionName }}
              </span>
              <RouterLink
                v-if="ev.playerId"
                :to="{ name: 'player', params: { id: ev.playerId } }"
                class="text-on-surface font-semibold truncate hover:text-primary"
              >
                {{ ev.playerName }}
              </RouterLink>
              <span v-else class="text-on-surface font-semibold truncate">{{ ev.playerName }}</span>
              <span v-if="ev.detail" class="text-outline text-[11px] truncate">{{ ev.detail }}</span>
            </div>
            <span class="text-outline text-[11px] shrink-0 font-medium">
              <ClubCrest
                v-if="ev.clubId"
                :club-id="ev.clubId"
                :size="16"
              />
              <span v-else>{{ ev.clubName }}</span>
            </span>
          </div>
        </div>
        <div v-else class="text-xs text-on-surface-variant italic">
          {{ t('match.postMatch.noKeyEvents') }}
        </div>
      </div>

      <!-- Suspensões e Lesões (Disciplinary & Medical Occurrences) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <!-- Suspensões -->
        <div class="p-3 rounded-lg bg-surface-container-low border border-outline-variant/10 flex flex-col gap-1.5">
          <div class="flex items-center gap-1.5">
            <span class="text-error text-xs">🟥</span>
            <span class="font-headline-sm text-xs font-bold text-on-surface uppercase tracking-wider">
              {{ t('inbox.matchReport.suspensions') }}
            </span>
          </div>
          <div v-if="suspendedList.length > 0" class="flex flex-col gap-1">
            <div
              v-for="s in suspendedList"
              :key="s.playerId"
              class="flex items-center justify-between text-xs py-0.5"
            >
              <RouterLink
                :to="{ name: 'player', params: { id: s.playerId } }"
                class="text-on-surface font-semibold hover:text-primary truncate"
              >
                {{ s.playerName }}
              </RouterLink>
              <span class="text-error font-data-mono text-[10px] shrink-0 font-bold">
                {{ s.reason }}
              </span>
            </div>
          </div>
          <span v-else class="text-[11px] text-outline italic">
            {{ t('match.postMatch.noSuspensions') }}
          </span>
        </div>

        <!-- Lesões -->
        <div class="p-3 rounded-lg bg-surface-container-low border border-outline-variant/10 flex flex-col gap-1.5">
          <div class="flex items-center gap-1.5">
            <span class="text-tertiary-container text-xs">🚑</span>
            <span class="font-headline-sm text-xs font-bold text-on-surface uppercase tracking-wider">
              {{ t('inbox.matchReport.injuries') }}
            </span>
          </div>
          <div v-if="injuredList.length > 0" class="flex flex-col gap-1">
            <div
              v-for="inj in injuredList"
              :key="inj.playerId"
              class="flex items-center justify-between text-xs py-0.5"
            >
              <RouterLink
                :to="{ name: 'player', params: { id: inj.playerId } }"
                class="text-on-surface font-semibold hover:text-primary truncate"
              >
                {{ inj.playerName }}
              </RouterLink>
              <span class="text-tertiary-container font-data-mono text-[10px] shrink-0 font-bold">
                {{ t('match.postMatch.injuryNotice') }}
              </span>
            </div>
          </div>
          <span v-else class="text-[11px] text-outline italic">
            {{ t('match.postMatch.noInjuries') }}
          </span>
        </div>
      </div>
    </div>

    <!-- Direct Action Button: "Ver Partida" -->
    <div class="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/15">
      <button
        v-if="matchId"
        type="button"
        class="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer font-bold shadow-sm"
        @click="goToMatch"
      >
        <span class="material-symbols-outlined text-[18px]">sports_soccer</span>
        {{ t('inbox.actions.viewMatch') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage, Match, Player } from '@eleven/shared-types'
import matchesRepo from '@/db/repositories/matchesRepo'
import playersRepo from '@/db/repositories/playersRepo'
import ClubCrest from '@/components/app/ClubCrest.vue'

const props = defineProps<{
  message: InboxMessage
  clubsMap: Record<string, Club>
}>()

const { t } = useI18n()
const router = useRouter()

const matchData = ref<Match | null>(null)
const playersMap = ref(new Map<string, Player>())

const matchId = computed(() => {
  if (props.message.id.startsWith('inbox_match_')) {
    return props.message.id.replace('inbox_match_', '')
  }
  return null
})

async function loadMatchDetails(): Promise<void> {
  if (!matchId.value) return
  const m = await matchesRepo.getById(matchId.value)
  if (m) {
    matchData.value = m
    const [homePlayers, awayPlayers] = await Promise.all([
      playersRepo.getByClubId(m.homeClubId),
      playersRepo.getByClubId(m.awayClubId),
    ])
    playersMap.value = new Map(
      [...homePlayers, ...awayPlayers].map((p) => [p.id, p]),
    )
  }
}

onMounted(() => {
  void loadMatchDetails()
})

watch(() => props.message.id, () => {
  void loadMatchDetails()
})

// Parse Match Details from message title & subtitle as fallback
const parsedTitle = computed(() => {
  const regex = /Resultado:\s*(.*?)\s+(\d+)\s+x\s+(\d+)\s+(.*)/i
  const m = props.message.title.match(regex)
  if (m) {
    return {
      homeName: m[1].trim(),
      homeGoals: m[2],
      awayGoals: m[3],
      awayName: m[4].trim(),
    }
  }
  return null
})

const homeClubName = computed(() => {
  if (matchData.value?.homeClubId && props.clubsMap[matchData.value.homeClubId]) {
    return props.clubsMap[matchData.value.homeClubId].name
  }
  return parsedTitle.value?.homeName ?? 'Mandante'
})

const awayClubName = computed(() => {
  if (matchData.value?.awayClubId && props.clubsMap[matchData.value.awayClubId]) {
    return props.clubsMap[matchData.value.awayClubId].name
  }
  return parsedTitle.value?.awayName ?? 'Visitante'
})

const homeGoals = computed(() => {
  if (matchData.value?.result) {
    return String(matchData.value.result.homeGoals)
  }
  return parsedTitle.value?.homeGoals ?? '0'
})

const awayGoals = computed(() => {
  if (matchData.value?.result) {
    return String(matchData.value.result.awayGoals)
  }
  return parsedTitle.value?.awayGoals ?? '0'
})

const homeClub = computed<Club | null>(() => {
  if (matchData.value?.homeClubId && props.clubsMap[matchData.value.homeClubId]) {
    return props.clubsMap[matchData.value.homeClubId]
  }
  const name = homeClubName.value.toLowerCase()
  return Object.values(props.clubsMap).find((c) =>
    c.name.toLowerCase().includes(name) || (c.shortName && c.shortName.toLowerCase().includes(name)),
  ) ?? null
})

const awayClub = computed<Club | null>(() => {
  if (matchData.value?.awayClubId && props.clubsMap[matchData.value.awayClubId]) {
    return props.clubsMap[matchData.value.awayClubId]
  }
  const name = awayClubName.value.toLowerCase()
  return Object.values(props.clubsMap).find((c) =>
    c.name.toLowerCase().includes(name) || (c.shortName && c.shortName.toLowerCase().includes(name)),
  ) ?? null
})

const competitionName = computed(() => {
  return props.message.subtitle.split('•')[0]?.trim() || ''
})

const realKeyActions = computed(() => {
  if (!matchData.value?.events) return []

  return matchData.value.events
    .filter((e) => e.type !== 'tactic_highlight')
    .sort((a, b) => a.minute - b.minute)
    .map((ev) => {
      const p = ev.playerId ? playersMap.value.get(ev.playerId) : undefined
      const pName = p?.displayName || p?.name || (ev.playerId ?? '—')
      const club = props.clubsMap[ev.clubId]
      const cName = club?.shortName || club?.name || ev.clubId

      let actionName = ''
      let badgeClass = ''
      let detail = ''

      switch (ev.type) {
        case 'goal':
          actionName = t('match.postMatch.actionGoal')
          badgeClass = 'bg-primary/20 text-primary border border-primary/30'
          if (ev.relatedPlayerId) {
            const rel = playersMap.value.get(ev.relatedPlayerId)
            const relName = rel?.displayName || rel?.name || ev.relatedPlayerId
            detail = `(${t('match.postMatch.assistBy', { name: relName })})`
          }
          break
        case 'yellow_card':
          actionName = t('match.postMatch.actionYellowCard')
          badgeClass = 'bg-tertiary-container/20 text-tertiary-container border border-tertiary-container/30'
          break
        case 'red_card':
          actionName = t('match.postMatch.actionRedCard')
          badgeClass = 'bg-error-container/25 text-error border border-error/35'
          detail = `(${t('match.postMatch.suspensionNotice')})`
          break
        case 'substitution': {
          actionName = t('match.postMatch.actionSub')
          badgeClass = 'bg-surface-container-high text-on-surface border border-outline-variant/30'
          const inP = ev.relatedPlayerId ? playersMap.value.get(ev.relatedPlayerId) : undefined
          const inName = inP?.displayName || inP?.name || ev.relatedPlayerId
          detail = inName ? `➔ ${inName}` : ''
          break
        }
        case 'injury':
          actionName = t('match.postMatch.actionInjury')
          badgeClass = 'bg-error-container/20 text-error border border-error/30'
          detail = `(${t('match.postMatch.injuryNotice')})`
          break
        default:
          actionName = ev.type
          badgeClass = 'bg-surface-container text-outline'
      }

      return {
        minute: ev.minute,
        actionName,
        badgeClass,
        playerId: ev.playerId,
        playerName: pName,
        detail,
        clubId: ev.clubId,
        clubName: cName,
      }
    })
})

const suspendedList = computed(() => {
  if (!matchData.value) return []
  const list: Array<{ playerId: string; playerName: string; reason: string }> = []
  const perfs = matchData.value.playerPerformances ?? []

  for (const p of perfs) {
    if (p.redCards > 0 || p.yellowCards >= 2) {
      const pl = playersMap.value.get(p.playerId)
      list.push({
        playerId: p.playerId,
        playerName: pl?.displayName || pl?.name || p.playerId,
        reason: p.redCards > 0 ? t('match.postMatch.actionRedCard') : t('match.postMatch.suspensionNotice'),
      })
    }
  }

  for (const ev of matchData.value.events ?? []) {
    if (ev.type === 'red_card' && ev.playerId) {
      if (!list.some((item) => item.playerId === ev.playerId)) {
        const pl = playersMap.value.get(ev.playerId)
        list.push({
          playerId: ev.playerId,
          playerName: pl?.displayName || pl?.name || ev.playerId,
          reason: t('match.postMatch.actionRedCard'),
        })
      }
    }
  }

  return list
})

const injuredList = computed(() => {
  if (!matchData.value) return []
  const list: Array<{ playerId: string; playerName: string }> = []
  const perfs = matchData.value.playerPerformances ?? []

  for (const p of perfs) {
    if (p.injured) {
      const pl = playersMap.value.get(p.playerId)
      list.push({
        playerId: p.playerId,
        playerName: pl?.displayName || pl?.name || p.playerId,
      })
    }
  }

  for (const ev of matchData.value.events ?? []) {
    if (ev.type === 'injury' && ev.playerId) {
      if (!list.some((item) => item.playerId === ev.playerId)) {
        const pl = playersMap.value.get(ev.playerId)
        list.push({
          playerId: ev.playerId,
          playerName: pl?.displayName || pl?.name || ev.playerId,
        })
      }
    }
  }

  return list
})

function goToMatch(): void {
  if (matchId.value) {
    router.push({ name: 'match', params: { id: matchId.value } })
  } else {
    router.push({ name: 'competitions' })
  }
}
</script>
