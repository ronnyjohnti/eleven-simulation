<template>
  <section
    class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-4"
    data-testid="penalty-shootout"
  >
    <header class="flex items-center justify-between gap-3">
      <h2 class="font-headline text-sm font-bold text-on-surface flex items-center gap-2">
        <span class="material-symbols-outlined text-[18px] text-primary">sports_soccer</span>
        {{ t('match.shootout.title') }}
      </h2>
      <button
        v-if="!isOver"
        type="button"
        class="px-3 py-1.5 rounded-lg bg-surface-container-high text-xs font-semibold text-on-surface hover:text-primary cursor-pointer"
        @click="showAll"
      >
        {{ t('match.shootout.skip') }}
      </button>
    </header>

    <div
      v-for="side in sides"
      :key="side.key"
      class="flex flex-col sm:flex-row sm:items-start gap-3"
    >
      <div class="flex items-center gap-2 sm:w-56 shrink-0 min-w-0">
        <ClubCrest :club-id="side.clubId" :size="28" />
        <span class="text-sm font-semibold text-on-surface truncate flex-1">{{ side.name }}</span>
        <strong class="font-data-mono text-lg text-on-surface">{{ side.score }}</strong>
      </div>
      <ol class="flex flex-wrap gap-2" aria-live="polite">
        <li v-for="(kick, index) in side.kicks" :key="index" class="w-20 text-center">
          <span
            class="material-symbols-outlined text-[24px]"
            :class="kick.scored ? 'text-primary' : 'text-error'"
            role="img"
            :aria-label="t(kick.scored ? 'match.shootout.scored' : 'match.shootout.missed')"
          >
            {{ kick.scored ? 'check_circle' : 'cancel' }}
          </span>
          <span class="block text-[11px] text-on-surface-variant truncate">
            {{
              kick.playerId
                ? playerName(kick.playerId)
                : t('match.shootout.unknownTaker', { n: index + 1 })
            }}
          </span>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PenaltyShootout } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

const KICK_INTERVAL_MS = 900

const props = defineProps<{
  shootout: PenaltyShootout
  homeClubId: string
  awayClubId: string
  homeClubName: string
  awayClubName: string
  playerName: (playerId: string) => string
}>()

const emit = defineEmits<{ revealed: [] }>()

const { t } = useI18n()

/** Older matches only have the final score of the shootout. */
const kicks = computed(() => props.shootout.kicks ?? [])
const shown = ref(0)
const isOver = computed(() => shown.value >= kicks.value.length)

const sides = computed(() =>
  (['home', 'away'] as const).map((key) => {
    const own = kicks.value.slice(0, shown.value).filter((kick) => kick.side === key)
    return {
      key,
      clubId: key === 'home' ? props.homeClubId : props.awayClubId,
      name: key === 'home' ? props.homeClubName : props.awayClubName,
      kicks: own,
      score: isOver.value ? props.shootout[key] : own.filter(({ scored }) => scored).length,
    }
  }),
)

function showAll() {
  shown.value = kicks.value.length
}

let timer: number | undefined
onMounted(() => {
  timer = window.setInterval(() => shown.value++, KICK_INTERVAL_MS)
})
onUnmounted(() => window.clearInterval(timer))

watch(
  isOver,
  (over) => {
    if (!over) return
    window.clearInterval(timer)
    emit('revealed')
  },
  { immediate: true },
)
</script>
