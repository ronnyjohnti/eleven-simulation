<template>
  <div class="space-y-6">
    <!-- Metadados da Base -->
    <div class="panel">
      <div class="panel-header">
        <h2 class="font-bold">{{ t('patchEditor.meta.name') }} & {{ t('patchEditor.tabs.general') }}</h2>
      </div>
      <div class="panel-body grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="label">{{ t('patchEditor.meta.id') }}</label>
          <input
            v-model="database.id"
            type="text"
            class="input-field"
            :placeholder="t('patchEditor.fields.idExample')"
          />
        </div>
        <div>
          <label class="label">{{ t('patchEditor.meta.name') }}</label>
          <input
            v-model="database.name"
            type="text"
            class="input-field"
            :placeholder="t('patchEditor.fields.nameExample')"
          />
        </div>
        <div class="md:col-span-2">
          <label class="label">{{ t('patchEditor.meta.description') }}</label>
          <textarea
            v-model="database.description"
            rows="2"
            class="input-field"
            :placeholder="t('patchEditor.fields.descriptionExample')"
          ></textarea>
        </div>
        <div>
          <label class="label">{{ t('patchEditor.meta.startDate') }}</label>
          <input
            v-model="database.startDate"
            type="text"
            class="input-field"
            placeholder="2026-01-04T00:00:00.000Z"
          />
        </div>
      </div>
    </div>

    <!-- Competições, Ligas, Copas Nacionais e Continentais -->
    <div class="panel">
      <div class="panel-header flex items-center justify-between">
        <h2 class="font-bold">{{ t('patchEditor.leagues.title') }} ({{ database.leagues.length }})</h2>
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
                <th class="p-2">{{ t('patchEditor.leagues.relegationSpots') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.promotionSpots') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.continentalSpots') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.foreignPlayerLimit') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.maxRegisteredPlayers') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.squadNumberingRule') }}</th>
                <th class="p-2">{{ t('patchEditor.leagues.championPrize') }}</th>
                <th class="p-2 text-right">{{ t('patchEditor.table.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(lg, idx) in database.leagues"
                :key="lg.id || idx"
                class="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]"
              >
                <td class="p-2 min-w-[160px]">
                  <input v-model="lg.name" type="text" class="input-inline font-medium" :placeholder="t('patchEditor.leagues.name')" />
                  <span class="text-[10px] text-[var(--color-text-secondary)] font-mono block mt-1">ID: {{ lg.id }}</span>
                </td>
                <td class="p-2">
                  <select v-model="lg.type" class="select-inline w-28">
                    <option value="league">{{ t('patchEditor.fields.typeLeague') }}</option>
                    <option value="cup">{{ t('patchEditor.fields.typeCup') }}</option>
                    <option value="continental">{{ t('patchEditor.fields.typeContinental') }}</option>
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
                  <select v-model="lg.format" class="select-inline w-36">
                    <option value="round_robin">{{ t('patchEditor.fields.formatRoundRobin') }}</option>
                    <option value="knockout">{{ t('patchEditor.fields.formatKnockout') }}</option>
                    <option value="two_legged_knockout">{{ t('patchEditor.fields.formatTwoLegs') }}</option>
                    <option value="groups_knockout">{{ t('patchEditor.fields.formatGroups') }}</option>
                  </select>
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
                  <input
                    :value="lg.prizes?.champion || 0"
                    type="number"
                    step="50000"
                    class="input-inline w-24"
                    @input="updatePrize(lg, $event)"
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
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DatabaseDefinition, DatabaseLeagueDefinition } from '@eleven/database-schema'
import BaseButton from '@/components/base/BaseButton.vue'

const database = defineModel<DatabaseDefinition>('database', { required: true })

const { t } = useI18n()

function addLeague() {
  const currentLeaguesInCountry = database.value.leagues.filter((l) => l.country === 'BRA')
  const nextTier = currentLeaguesInCountry.length + 1

  database.value.leagues.push({
    id: `comp-${Date.now()}`,
    name: t('patchEditor.fields.newCompetition'),
    country: 'BRA',
    tier: nextTier, // Obriga a ter tier
    type: 'league',
    format: 'round_robin',
    relegationSpots: 4,
    promotionSpots: 4,
    continentalSpots: 6,
    foreignPlayerLimit: 7,
    maxRegisteredPlayers: 35,
    squadNumberingRule: 'free',
    prizes: {
      champion: 10000000,
    },
    clubIds: [],
  })
}

function removeLeague(index: number) {
  database.value.leagues.splice(index, 1)
}

function updatePrize(lg: DatabaseLeagueDefinition, event: Event) {
  const val = Number((event.target as HTMLInputElement).value) || 0
  if (!lg.prizes) lg.prizes = {}
  lg.prizes.champion = val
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
.label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--color-text);
}
.input-field {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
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
