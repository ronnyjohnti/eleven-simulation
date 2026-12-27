<template>
  <div>
    <h3 class="font-semibold text-sm text-on-surface mb-2">{{ t('patchEditor.cups.phases') }}</h3>
    <ol class="flex flex-col gap-2">
      <li
        v-for="(phase, index) in phases"
        :key="index"
        class="p-3 rounded-lg bg-surface-container-low flex flex-col gap-3"
      >
        <div class="flex flex-wrap items-end gap-3">
          <div class="w-24">
            <strong class="block text-sm text-on-surface">
              {{ t('competitions.stages.round', { n: index + 1 }) }}
            </strong>
            <span class="text-xs text-on-surface-variant">
              {{ t('competitions.clubCount', { count: sizes[index] ?? 0 }) }}
            </span>
          </div>
          <label class="field w-36">
            {{ t('patchEditor.cups.legs') }}
            <select :value="phase.weeks.length" @change="setLegs(phase, $event)">
              <option :value="1">{{ t('patchEditor.cups.oneLeg') }}</option>
              <option :value="2">{{ t('patchEditor.cups.twoLegs') }}</option>
            </select>
          </label>
          <label class="field w-28">
            {{ t('patchEditor.cups.firstWeek') }}
            <input v-model.number="phase.weeks[0]" type="number" min="0" max="51" />
          </label>
          <label v-if="phase.weeks.length === 2" class="field w-28">
            {{ t('patchEditor.cups.secondWeek') }}
            <input v-model.number="phase.weeks[1]" type="number" min="0" max="51" />
          </label>
          <label class="flex items-center gap-2 text-xs text-on-surface py-2">
            <input v-model="phase.regional" type="checkbox" />
            {{ t('patchEditor.cups.regional') }}
          </label>
          <label v-if="phase.regional" class="flex items-center gap-2 text-xs text-on-surface py-2">
            <input v-model="phase.avoidSameState" type="checkbox" />
            {{ t('patchEditor.cups.avoidSameState') }}
          </label>
          <BaseButton
            class="ml-auto"
            variant="ghost"
            radius="control"
            :aria-label="t('patchEditor.cups.removePhase', { n: index + 1 })"
            @click="phases.splice(index, 1)"
          >
            ✕
          </BaseButton>
        </div>

        <div v-for="(entry, i) in phase.entries" :key="i" class="flex flex-wrap items-end gap-3">
          <label class="field w-48">
            {{ t('patchEditor.cups.entries') }}
            <select :value="entry.from" @change="setSource(phase, i, $event)">
              <option value="league">{{ t('patchEditor.cups.fromLeague') }}</option>
              <option value="ranking">{{ t('patchEditor.cups.fromRanking') }}</option>
              <option value="winners">{{ t('patchEditor.cups.fromWinners') }}</option>
            </select>
          </label>
          <label v-if="entry.from === 'league'" class="field w-56">
            {{ t('patchEditor.cups.league') }}
            <select v-model="entry.leagueId">
              <option v-for="league in leagues" :key="league.id" :value="league.id">
                {{ league.name }}
              </option>
            </select>
          </label>
          <label v-else class="field w-28">
            {{ t('patchEditor.cups.count') }}
            <input v-model.number="entry.clubs" type="number" min="1" />
          </label>
          <label v-if="entry.from === 'winners'" class="field flex-1 min-w-48">
            {{ t('patchEditor.cups.winnerIds') }}
            <input
              :value="entry.clubIds?.join(', ')"
              type="text"
              @change="entry.clubIds = idsOf($event)"
            />
          </label>
          <BaseButton
            variant="ghost"
            radius="control"
            :aria-label="t('patchEditor.cups.removeEntry')"
            @click="phase.entries?.splice(i, 1)"
          >
            ✕
          </BaseButton>
        </div>
        <button
          type="button"
          class="self-start text-xs font-semibold text-primary hover:underline"
          @click="phase.entries = [...(phase.entries ?? []), { from: 'ranking', clubs: 2 }]"
        >
          + {{ t('patchEditor.cups.addEntry') }}
        </button>
      </li>
    </ol>
    <BaseButton class="mt-3" variant="ghost" radius="control" @click="addPhase">
      + {{ t('patchEditor.cups.addPhase') }}
    </BaseButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupEntry, CupPhase } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { cupPhaseSizes } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'

const props = defineProps<{
  leagues: DatabaseLeagueDefinition[]
  leagueSize: (leagueId: string) => number
}>()

const phases = defineModel<CupPhase[]>('phases', { required: true })

const { t } = useI18n()

const sizes = computed(() => cupPhaseSizes(phases.value, props.leagueSize))

const textOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const idsOf = (event: Event) =>
  textOf(event)
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)

function setLegs(phase: CupPhase, event: Event) {
  const [first] = phase.weeks
  phase.weeks = textOf(event) === '2' ? [first, first + 1] : [first]
}

function setSource(phase: CupPhase, index: number, event: Event) {
  const from = textOf(event) as CupEntry['from']
  const current = phase.entries?.[index]
  const clubs = current && current.from !== 'league' ? current.clubs : 2
  phase.entries?.splice(
    index,
    1,
    from === 'league' ? { from, leagueId: props.leagues[0]?.id ?? '' } : { from, clubs },
  )
}

function addPhase() {
  const lastWeek = phases.value.at(-1)?.weeks.at(-1) ?? -1
  phases.value.push({ weeks: [lastWeek + 1] })
}
</script>

<style scoped src="./cup-fields.css"></style>
