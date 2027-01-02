<template>
  <div
    class="fixed inset-0 z-50 flex flex-col bg-surface"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
    data-testid="match-tactics"
    @click="menu = null"
  >
    <header
      class="flex flex-wrap items-center gap-x-6 gap-y-1 px-3 lg:px-5 py-2 bg-surface-container-low border-b border-outline-variant/15"
    >
      <h2 class="font-headline text-base font-bold text-on-surface">
        {{ title }}
        <span class="ml-1 font-data text-sm text-primary">{{ minute }}</span>
      </h2>
      <MatchChangesCounter
        :changes-left="changesLeft"
        :substitutions="plan.substitutionsLeft.value"
        :stops="plan.stopsLeft.value"
      />
      <p v-if="changesLeft.isFree" class="hidden md:block text-xs text-primary">
        {{ t('match.tacticsWindow.freeStop') }}
      </p>
    </header>

    <SegmentedControl v-model="tab" class="lg:hidden mx-3 mt-2" :options="tabs" />

    <div
      class="flex-1 min-h-0 p-3 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)_21rem] lg:gap-3"
    >
      <MatchPlanSettings
        class="h-full overflow-y-auto"
        :class="visibleOn('plan')"
        :formation="draft.formation"
        :tactical-style="draft.style"
        :instructions="draft.instructions"
        @formation="plan.setFormation"
        @style="plan.setStyle"
        @instruction="plan.toggleInstruction"
        @preset="plan.applyPreset"
      />

      <div class="h-full min-h-0 flex-col gap-2" :class="visibleOn('pitch')">
        <div class="board-frame flex-1 min-h-0 flex items-center justify-center">
          <FootballPitch
            class="board"
            orientation="vertical"
            interactive
            :players="plan.pitchPlayers.value"
            :zones="plan.pitchZones.value"
            :selected-player-id="plan.selectedId.value"
            @drop-player="({ playerId, slot }) => plan.place(playerId, slot)"
            @select-player="plan.selectPlayer"
            @select-zone="plan.selectZone"
            @open-position-menu="openMenu"
            @open-player-menu="openPlayerMenu"
          />
        </div>
        <MatchSelectedPlayer
          :player="plan.selected.value"
          @position="plan.choosePosition"
          @replace="tab = 'bench'"
        />
      </div>

      <div class="h-full min-h-0 flex-col gap-3" :class="visibleOn('bench')">
        <MatchBenchList
          class="flex-1"
          :players="plan.bench.value"
          :selected-id="plan.selectedId.value"
          :disabled="!changesLeft.canStop || changesLeft.substitutions === 0"
          @select="selectReserve"
        />
        <MatchPlannedChanges
          :swaps="plan.swaps.value"
          :impact="plan.impact.value"
          @undo="plan.undo"
        />
      </div>
    </div>

    <footer
      class="flex flex-wrap items-center justify-end gap-2 px-3 lg:px-5 py-2 bg-surface-container-low border-t border-outline-variant/15"
    >
      <p v-if="notice" role="alert" class="mr-auto text-xs font-semibold text-tertiary-container">
        {{ notice }}
      </p>
      <RowButton
        v-if="plan.isChanged.value"
        icon="restart_alt"
        class="h-10"
        @click="plan.discard"
      >
        {{ t('match.tacticsWindow.discard') }}
      </RowButton>
      <RowButton
        :icon="plan.isChanged.value ? 'check' : 'play_arrow'"
        tone="primary"
        class="h-10"
        :disabled="Boolean(plan.problem.value)"
        @click="plan.isChanged.value ? $emit('confirm', plan.update()) : $emit('close')"
      >
        {{ t(plan.isChanged.value ? 'match.tacticsWindow.confirm' : 'match.tacticsWindow.back') }}
      </RowButton>
    </footer>

    <TacticsContextMenus
      :menu="menu"
      :position-options="menuPositions"
      :player-positions="[]"
      :slot-position="positionAt"
      :is-goalkeeper="() => false"
      @choose-position="chooseFromMenu"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import type { ChangesLeft, TeamUpdate } from '@eleven/simulation-engine'
import FootballPitch from '@/components/app/FootballPitch.vue'
import RowButton from '@/components/app/RowButton.vue'
import SegmentedControl from '@/components/app/SegmentedControl.vue'
import MatchBenchList from '@/components/match/MatchBenchList.vue'
import MatchChangesCounter from '@/components/match/MatchChangesCounter.vue'
import MatchPlanSettings from '@/components/match/MatchPlanSettings.vue'
import MatchPlannedChanges from '@/components/match/MatchPlannedChanges.vue'
import MatchSelectedPlayer from '@/components/match/MatchSelectedPlayer.vue'
import TacticsContextMenus, { type TacticsContextMenu } from '@/components/tactics/TacticsContextMenus.vue'
import { useMatchTactics } from '@/composables/useMatchTactics'
import type { MatchPlayerRow } from '@/composables/useMatchTeams'
import { FIELD_ZONES } from '@/utils/tacticsZones'

type Tab = 'pitch' | 'bench' | 'plan'

const props = defineProps<{
  title: string
  minute: string
  tactics: TacticalSetup
  players: Map<string, Player>
  rows: MatchPlayerRow[]
  sentOffIds: Set<string>
  changesLeft: ChangesLeft
  playerName: (playerId: string) => string
  initialPlayerId: string
  error: string
}>()

const emit = defineEmits<{ close: []; confirm: [update: TeamUpdate] }>()

const { t } = useI18n()
// The match is paused while the window is open, so nothing of this changes meanwhile
const plan = useMatchTactics(props, props.initialPlayerId)
const { draft } = plan

const notice = computed(() => plan.problem.value || plan.message.value || props.error)

/** A narrow screen shows one part at a time. */
const tab = ref<Tab>('pitch')
const tabs = computed(() => [
  { id: 'pitch' as const, label: t('match.screen.tabs.pitch') },
  {
    id: 'bench' as const,
    label: t('match.tacticsWindow.bench'),
    badge: draft.value.swaps.length,
  },
  { id: 'plan' as const, label: t('match.tacticsWindow.plan') },
])
const visibleOn = (own: Tab) => (tab.value === own ? 'flex' : 'hidden lg:flex')

function selectReserve(playerId: string) {
  plan.selectPlayer(playerId)
  tab.value = 'pitch'
}

const menu = ref<TacticsContextMenu | null>(null)
const menuPositions = computed(() =>
  menu.value?.slot === undefined ? [] : (FIELD_ZONES[menu.value.slot]?.positions ?? []),
)
const positionAt = (slot: number): PositionCode =>
  draft.value.lineup.find((entry) => entry.slot === slot)?.position ??
  FIELD_ZONES[slot]?.positions[0] ??
  'CM'

function openMenu({ slot, x, y }: { slot: number; x: number; y: number }) {
  // Only who is there can have another role in the zone
  if (!draft.value.lineup.some((entry) => entry.slot === slot)) return
  menu.value = {
    type: 'position',
    slot,
    x: Math.max(8, Math.min(x, window.innerWidth - 180)),
    y: Math.max(8, Math.min(y, window.innerHeight - 150)),
  }
}

function openPlayerMenu({ playerId, x, y }: { playerId: string; x: number; y: number }) {
  const entry = draft.value.lineup.find((candidate) => candidate.playerId === playerId)
  if (entry) openMenu({ slot: entry.slot, x, y })
}

function chooseFromMenu(slot: number, position: PositionCode) {
  plan.choosePosition(slot, position)
  menu.value = null
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (menu.value) menu.value = null
  else if (!plan.isChanged.value) emit('close')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.board-frame {
  container-type: size;
}
/* The whole pitch fits in the space there is */
.board-frame .board.pitch.vertical {
  width: min(100cqw, 65.6cqh);
  height: auto;
  max-height: none;
}
</style>
