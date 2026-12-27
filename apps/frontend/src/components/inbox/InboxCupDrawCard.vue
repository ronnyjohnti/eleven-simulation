<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <div class="bg-surface-container rounded-2xl p-5 border border-outline-variant/15 flex flex-col gap-4 shadow-sm">
      <!-- Cup Draw Header -->
      <div class="flex items-center justify-between border-b border-outline-variant/15 pb-3 flex-wrap gap-2">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-500/15 text-tertiary-container flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-[24px]">emoji_events</span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-bold">
              {{ t('inbox.cupDraw.title') }}
            </span>
            <h3 class="font-headline-sm text-base text-on-surface font-bold">
              {{ message.title }}
            </h3>
          </div>
        </div>

        <span class="px-2.5 py-1 rounded-full bg-surface-container-highest text-secondary text-xs font-data-mono font-bold">
          {{ message.subtitle }}
        </span>
      </div>

      <!-- Spotlight: User Club Matchup (if present in body) -->
      <div
        v-if="userMatchup"
        class="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/20 flex flex-col gap-3 shadow-inner"
      >
        <span class="font-label-xs text-[10px] uppercase tracking-wider text-primary font-bold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[14px]">star</span>
          {{ t('inbox.cupDraw.yourMatch') }}
        </span>

        <div class="flex items-center justify-around py-2">
          <!-- Home Club -->
          <div class="flex flex-col items-center gap-1.5 min-w-[120px] text-center">
            <ClubCrest v-if="userMatchup.homeClub" :club="userMatchup.homeClub" :size="40" />
            <div v-else class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-outline">
              <span class="material-symbols-outlined text-[20px]">shield</span>
            </div>
            <span class="font-headline-sm text-sm font-bold text-on-surface max-w-[140px] truncate">
              {{ userMatchup.homeName }}
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold font-data-mono uppercase tracking-wider" :class="userMatchup.isHome ? 'bg-primary/20 text-primary' : 'bg-surface-container text-outline'">
              {{ t('inbox.cupDraw.homeAdvantage') }}
            </span>
          </div>

          <!-- VS Badge -->
          <div class="flex flex-col items-center gap-1">
            <span class="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center font-display-md text-xs font-bold text-outline">
              VS
            </span>
          </div>

          <!-- Away Club -->
          <div class="flex flex-col items-center gap-1.5 min-w-[120px] text-center">
            <ClubCrest v-if="userMatchup.awayClub" :club="userMatchup.awayClub" :size="40" />
            <div v-else class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-outline">
              <span class="material-symbols-outlined text-[20px]">shield</span>
            </div>
            <span class="font-headline-sm text-sm font-bold text-on-surface max-w-[140px] truncate">
              {{ userMatchup.awayName }}
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold font-data-mono uppercase tracking-wider" :class="!userMatchup.isHome ? 'bg-primary/20 text-primary' : 'bg-surface-container text-outline'">
              {{ t('inbox.cupDraw.awayAdvantage') }}
            </span>
          </div>
        </div>
      </div>

      <!-- Narrative Dispatch Body -->
      <div v-if="narrativeIntro" class="p-3.5 rounded-xl bg-surface-container-low text-xs lg:text-sm text-on-surface leading-relaxed border border-outline-variant/10">
        <p class="whitespace-pre-line">{{ narrativeIntro }}</p>
      </div>

      <!-- List of All Drawn Matchups -->
      <div v-if="parsedMatchups.length > 0" class="flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <span class="font-label-xs text-[10px] uppercase tracking-wider text-outline font-bold">
            {{ t('inbox.cupDraw.allMatches') }} ({{ parsedMatchups.length }})
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
          <div
            v-for="(m, idx) in parsedMatchups"
            :key="idx"
            class="p-2.5 rounded-xl bg-surface-container-high/60 border border-outline-variant/15 flex items-center justify-between text-xs transition-colors hover:bg-surface-container-high"
            :class="m.isUserMatch ? 'ring-1 ring-primary/40 bg-primary/5' : ''"
          >
            <div class="flex items-center gap-2 truncate">
              <span v-if="m.isUserMatch" class="material-symbols-outlined text-primary text-[14px]">star</span>
              <span class="font-semibold text-on-surface truncate">{{ m.home }}</span>
            </div>
            <span class="text-outline font-data-mono px-1.5 shrink-0 text-[11px]">x</span>
            <div class="flex items-center justify-end gap-2 truncate">
              <span class="font-semibold text-on-surface truncate text-right">{{ m.away }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer Action -->
      <div class="pt-3 border-t border-outline-variant/15 flex items-center justify-end">
        <RouterLink
          to="/game/competitions"
          class="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 font-bold shadow-sm"
        >
          <span class="material-symbols-outlined text-[16px]">account_tree</span>
          <span>{{ t('inbox.cupDraw.viewBracket') }}</span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ClubCrest from '@/components/app/ClubCrest.vue'
import type { Club, InboxMessage } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  clubsMap: Record<string, Club>
}>()

const { t } = useI18n()

const bodyLines = computed(() => (props.message.body ?? '').split('\n'))

const narrativeIntro = computed(() => {
  const lines = bodyLines.value
  const endIdx = lines.findIndex((l) => l.startsWith('CONFRONTO DO SEU CLUBE:') || l.startsWith('TODOS OS CONFRONTOS'))
  if (endIdx > 0) {
    return lines.slice(0, endIdx).filter((l) => l.trim().length > 0).join('\n')
  }
  return lines[0] ?? ''
})

const parsedMatchups = computed(() => {
  const matches: Array<{ home: string; away: string; isUserMatch: boolean }> = []
  for (const line of bodyLines.value) {
    const trimmed = line.trim()
    if ((trimmed.startsWith('•') || trimmed.startsWith('⭐')) && trimmed.includes(' vs ')) {
      const isUserMatch = trimmed.startsWith('⭐')
      const clean = trimmed.replace(/^[•⭐]\s*/, '')
      const [home, away, ...rest] = clean.split(' vs ')
      if (home !== undefined && away !== undefined && rest.length === 0) {
        matches.push({
          home: home.trim(),
          away: away.trim(),
          isUserMatch,
        })
      }
    }
  }
  return matches
})

const userMatchup = computed(() => {
  const lines = bodyLines.value
  const confrontIdx = lines.findIndex((l) => l.startsWith('CONFRONTO DO SEU CLUBE:'))
  const versusLine = lines[confrontIdx + 1]
  if (confrontIdx >= 0 && versusLine) {
    const detailsLine = lines[confrontIdx + 2] ?? ''
    const [home, away, ...rest] = versusLine.split(' vs ')
    if (home !== undefined && away !== undefined && rest.length === 0) {
      const homeName = home.trim()
      const awayName = away.trim()
      const homeClub = Object.values(props.clubsMap).find((c) => c.name === homeName) ?? null
      const awayClub = Object.values(props.clubsMap).find((c) => c.name === awayName) ?? null
      const isHome = detailsLine.includes('Mandante')
      return {
        homeName,
        awayName,
        homeClub,
        awayClub,
        isHome,
      }
    }
  }

  // Fallback from parsed matchups
  const userMatch = parsedMatchups.value.find((m) => m.isUserMatch)
  if (userMatch) {
    const homeClub = Object.values(props.clubsMap).find((c) => c.name === userMatch.home) ?? null
    const awayClub = Object.values(props.clubsMap).find((c) => c.name === userMatch.away) ?? null
    return {
      homeName: userMatch.home,
      awayName: userMatch.away,
      homeClub,
      awayClub,
      isHome: true,
    }
  }

  return null
})
</script>
