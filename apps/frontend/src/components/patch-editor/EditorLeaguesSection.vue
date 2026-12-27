<template>
  <div class="panel">
    <div class="panel-header flex items-center justify-between">
      <h2 class="font-bold">{{ t('patchEditor.leagues.title') }} ({{ leagues.length }})</h2>
      <BaseButton variant="primary" radius="control" @click="addLeague">
        + {{ t('patchEditor.leagues.add') }}
      </BaseButton>
    </div>
    <div class="panel-body">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm border-collapse">
          <thead>
            <tr class="border-b border-[var(--color-border)] text-[var(--color-text-secondary)]">
              <th class="p-2">{{ t('patchEditor.leagues.name') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.type') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.country') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.tier') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.format') }}</th>
              <th class="p-2">{{ t('patchEditor.season.title') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.relegationSpots') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.promotionSpots') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.continentalSpots') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.foreignPlayerLimit') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.maxRegisteredPlayers') }}</th>
              <th class="p-2">{{ t('patchEditor.leagues.squadNumberingRule') }}</th>
              <th class="p-2">{{ t('patchEditor.currency') }}</th>
              <th class="p-2">{{ t('patchEditor.broadcast.title') }}</th>
              <th v-for="prize in PRIZES" :key="prize" class="p-2">
                {{ t(`patchEditor.leagues.${prize}Prize`) }}
              </th>
              <th class="p-2 text-right">{{ t('patchEditor.table.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(lg, idx) in leagues"
              :key="lg.id || idx"
              class="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]"
            >
              <td class="p-2 min-w-[160px]">
                <input v-model="lg.name" type="text" class="input-inline font-medium" :placeholder="t('patchEditor.leagues.name')" />
                <span class="text-[10px] text-[var(--color-text-secondary)] font-mono block mt-1">ID: {{ lg.id }}</span>
              </td>
              <td class="p-2">
                <select value="league" class="select-inline w-20" @change="$emit('to-cup', lg.id)">
                  <option value="league">{{ t('patchEditor.fields.typeLeague') }}</option>
                  <option value="cup">{{ t('patchEditor.fields.typeCup') }}</option>
                </select>
              </td>
              <td class="p-2">
                <input v-model="lg.country" type="text" class="input-inline w-16" maxlength="3" placeholder="BRA" />
              </td>
              <td class="p-2">
                <!-- Tier obrigatório por país -->
                <input
                  v-model.number="lg.tier"
                  type="number"
                  class="input-inline w-16"
                  min="1"
                  max="10"
                  required
                />
              </td>
              <td class="p-2">
                <select :value="lg.turns ?? ''" class="select-inline min-w-36" @change="setTurns(lg, $event)">
                  <option value="">{{ t('patchEditor.fields.turnsAuto') }}</option>
                  <option value="1">{{ t('patchEditor.cups.oneTurn') }}</option>
                  <option value="2">{{ t('patchEditor.cups.twoTurns') }}</option>
                </select>
              </td>
              <td class="p-2">
                <div class="grid grid-cols-3 gap-2 w-72">
                  <EditorSeasonFields v-model:season="lg.season" kind="league" />
                </div>
              </td>
              <td class="p-2">
                <input
                  v-model.number="lg.relegationSpots"
                  type="number"
                  class="input-inline w-14"
                  min="0"
                  max="8"
                />
              </td>
              <td class="p-2">
                <input
                  v-model.number="lg.promotionSpots"
                  type="number"
                  class="input-inline w-14"
                  min="0"
                  max="8"
                />
              </td>
              <td class="p-2">
                <input
                  v-model.number="lg.continentalSpots"
                  type="number"
                  class="input-inline w-14"
                  min="0"
                  max="16"
                />
              </td>
              <td class="p-2">
                <input
                  v-model.number="lg.foreignPlayerLimit"
                  type="number"
                  class="input-inline w-14"
                  min="0"
                  max="30"
                  :placeholder="t('patchEditor.fields.noLimit')"
                />
              </td>
              <td class="p-2">
                <input
                  v-model.number="lg.maxRegisteredPlayers"
                  type="number"
                  class="input-inline w-14"
                  min="11"
                  max="99"
                  placeholder="35"
                />
              </td>
              <td class="p-2">
                <select v-model="lg.squadNumberingRule" class="select-inline w-28">
                  <option value="free">{{ t('patchEditor.fields.numbersFree') }}</option>
                  <option value="1_to_25">{{ t('patchEditor.fields.numbersTo25') }}</option>
                  <option value="strict_starting_11">{{ t('patchEditor.fields.numbersFixed') }}</option>
                </select>
              </td>
              <td class="p-2">
                <EditorCurrencySelect
                  v-model="lg.currency"
                  class="select-inline w-28"
                  :country="lg.country"
                />
              </td>
              <td class="p-2">
                <div class="grid grid-cols-5 gap-2 w-[34rem] items-end">
                  <EditorBroadcastFields v-model="lg.broadcast" :currency="symbolOf(lg)" />
                </div>
              </td>
              <td v-for="prize in PRIZES" :key="prize" class="p-2">
                <input
                  :value="lg.prizes?.[prize] || 0"
                  type="number"
                  min="0"
                  step="50000"
                  class="input-inline w-24"
                  @input="updatePrize(lg, prize, $event)"
                />
              </td>
              <td class="p-2 text-right">
                <BaseButton variant="ghost" radius="control" @click="removeLeague(idx)">
                  ✕
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { currencyOfCountry } from '@eleven/simulation-engine'
import { currencySymbol } from '@/utils/money'
import BaseButton from '@/components/base/BaseButton.vue'
import EditorBroadcastFields from './EditorBroadcastFields.vue'
import EditorCurrencySelect from './EditorCurrencySelect.vue'
import EditorSeasonFields from './EditorSeasonFields.vue'

const PRIZES = ['champion', 'runnerUp', 'participation'] as const

const leagues = defineModel<DatabaseLeagueDefinition[]>('leagues', { required: true })
defineEmits<{ 'to-cup': [leagueId: string] }>()

const { t } = useI18n()

const symbolOf = ({ currency, country }: DatabaseLeagueDefinition) =>
  currencySymbol(currency ?? currencyOfCountry(country))

function addLeague() {
  const nextTier = leagues.value.filter((league) => league.country === 'BRA').length + 1
  leagues.value.push({
    id: `comp-${Date.now()}`,
    name: t('patchEditor.fields.newCompetition'),
    country: 'BRA',
    tier: nextTier, // Obriga a ter tier
    relegationSpots: 4,
    promotionSpots: 4,
    continentalSpots: 6,
    foreignPlayerLimit: 7,
    maxRegisteredPlayers: 35,
    squadNumberingRule: 'free',
    prizes: { champion: 10_000_000 },
    clubIds: [],
  })
}

function removeLeague(index: number) {
  leagues.value.splice(index, 1)
}

function setTurns(league: DatabaseLeagueDefinition, event: Event) {
  const turns = Number((event.target as HTMLSelectElement).value)
  if (turns === 1 || turns === 2) league.turns = turns
  else delete league.turns
}

function updatePrize(
  league: DatabaseLeagueDefinition,
  prize: (typeof PRIZES)[number],
  event: Event,
) {
  const amount = Number((event.target as HTMLInputElement).value) || 0
  league.prizes = { ...league.prizes, [prize]: amount }
}
</script>

<style scoped>
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.panel-header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
.panel-body {
  padding: 18px;
}
.input-inline,
.select-inline {
  width: 100%;
  padding: 4px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
</style>
