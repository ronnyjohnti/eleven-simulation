<template>
  <div class="space-y-4">
    <div class="panel">
      <div class="panel-header flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <h2 class="font-bold">{{ t('patchEditor.clubs.title') }} ({{ clubs.length }})</h2>
          <input
            v-model="searchTerm"
            type="text"
            :placeholder="t('patchEditor.clubs.search')"
            class="search-input"
          />
        </div>
        <BaseButton variant="primary" radius="control" @click="addClub">
          + {{ t('patchEditor.clubs.add') }}
        </BaseButton>
      </div>

      <div class="panel-body p-0">
        <div class="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table class="w-full text-left text-sm border-collapse">
            <thead class="sticky top-0 bg-[var(--color-surface-muted)] z-10 border-b border-[var(--color-border)]">
              <tr class="text-[var(--color-text-secondary)]">
                <th class="p-2 w-10 text-center">Escudo</th>
                <th class="p-2">ID</th>
                <th class="p-2">{{ t('patchEditor.clubs.name') }}</th>
                <th class="p-2">Liga</th>
                <th class="p-2">{{ t('patchEditor.clubs.headCoach') }}</th>
                <th class="p-2">{{ t('patchEditor.clubs.stadium') }}</th>
                <th class="p-2">{{ t('patchEditor.clubs.capacity') }}</th>
                <th class="p-2">{{ t('patchEditor.clubs.pitchQuality') }}</th>
                <th class="p-2">Patrocínio Master / Fornecedor</th>
                <th class="p-2">{{ t('patchEditor.clubs.trophies') }}</th>
                <th class="p-2 text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredClubs.length === 0">
                <td colspan="11" class="p-4 text-center text-[var(--color-text-secondary)]">
                  {{ t('patchEditor.clubs.empty') }}
                </td>
              </tr>
              <tr
                v-for="club in filteredClubs"
                :key="club.id"
                class="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]"
              >
                <td class="p-2 text-center">
                  <ClubCrest :club="club" :size="24" />
                </td>
                <td class="p-2">
                  <input v-model="club.id" type="text" class="input-inline w-24 font-mono text-xs" />
                </td>
                <td class="p-2">
                  <input v-model="club.name" type="text" class="input-inline font-medium min-w-[120px]" />
                  <input v-model="club.shortName" type="text" class="input-inline w-14 mt-1" maxlength="5" placeholder="Sigla" />
                </td>
                <td class="p-2">
                  <select v-model="club.competitionId" class="select-inline w-28">
                    <option value="">Sem Liga</option>
                    <option v-for="lg in leagues" :key="lg.id" :value="lg.id">
                      {{ lg.name }}
                    </option>
                  </select>
                </td>
                <td class="p-2">
                  <input
                    v-model="club.headCoachName"
                    type="text"
                    class="input-inline min-w-[110px]"
                    placeholder="Nome do Técnico"
                  />
                </td>
                <td class="p-2">
                  <!-- Permite selecionar estádio já existente ou digitar novo -->
                  <input
                    v-model="club.stadium.name"
                    type="text"
                    list="stadiums-list"
                    class="input-inline min-w-[130px]"
                    placeholder="Nome do Estádio"
                  />
                </td>
                <td class="p-2">
                  <input
                    v-model.number="club.stadium.capacity"
                    type="number"
                    step="1000"
                    class="input-inline w-20"
                  />
                </td>
                <td class="p-2">
                  <select v-model="club.stadium.pitchQuality" class="select-inline w-24">
                    <option value="poor">Ruim</option>
                    <option value="regular">Regular</option>
                    <option value="good">Bom</option>
                    <option value="excellent">Excelente</option>
                  </select>
                </td>
                <td class="p-2 min-w-[180px]">
                  <div class="space-y-1">
                    <input
                      :value="club.kitSponsors?.master || ''"
                      type="text"
                      class="input-inline text-xs"
                      placeholder="Master (ex: Petrobras)"
                      @input="updateSponsor(club, 'master', $event)"
                    />
                    <div class="flex gap-1">
                      <input
                        :value="club.kitSponsors?.kitSupplier || ''"
                        type="text"
                        class="input-inline text-xs"
                        placeholder="Fornecedor (Nike)"
                        @input="updateSponsor(club, 'kitSupplier', $event)"
                      />
                      <input
                        :value="club.kitSponsors?.sleeve || ''"
                        type="text"
                        class="input-inline text-xs"
                        placeholder="Manga"
                        @input="updateSponsor(club, 'sleeve', $event)"
                      />
                    </div>
                  </div>
                </td>
                <td class="p-2">
                  <div class="flex items-center gap-1">
                    <span class="text-xs font-semibold">{{ club.trophies?.length || 0 }}</span>
                    <BaseButton variant="ghost" radius="control" @click="openTrophiesModal(club)">
                      🏆
                    </BaseButton>
                  </div>
                </td>
                <td class="p-2 text-right">
                  <BaseButton variant="ghost" radius="control" @click="removeClub(club.id)">
                    ✕
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Lista de Estádios Compartilhados para Auto-complete -->
    <datalist id="stadiums-list">
      <option v-for="stadium in uniqueStadiums" :key="stadium" :value="stadium" />
    </datalist>

    <!-- Modal Rápido de Títulos do Clube -->
    <div
      v-if="selectedClubForTrophies"
      class="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
    >
      <div class="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl max-w-md w-full p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
          <h3 class="font-bold text-base">Histórico de Títulos: {{ selectedClubForTrophies.name }}</h3>
          <BaseButton variant="ghost" radius="control" @click="selectedClubForTrophies = null">✕</BaseButton>
        </div>

        <div class="max-h-60 overflow-y-auto space-y-2">
          <div
            v-for="(t, idx) in selectedClubForTrophies.trophies || []"
            :key="idx"
            class="flex items-center gap-2"
          >
            <input v-model="t.name" type="text" class="input-inline flex-1" placeholder="Nome do Título (ex: Libertadores)" />
            <input v-model.number="t.year" type="number" class="input-inline w-20" placeholder="Ano" />
            <BaseButton variant="ghost" radius="control" @click="removeTrophy(selectedClubForTrophies!, idx)">✕</BaseButton>
          </div>
          <p v-if="!selectedClubForTrophies.trophies?.length" class="text-xs text-[var(--color-text-secondary)]">
            Nenhum título cadastrado.
          </p>
        </div>

        <div class="flex justify-between pt-2">
          <BaseButton variant="ghost" radius="control" @click="addTrophy(selectedClubForTrophies)">
            + Adicionar Título
          </BaseButton>
          <BaseButton variant="primary" radius="control" @click="selectedClubForTrophies = null">
            Concluir
          </BaseButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import type { DatabaseDefinition } from '@eleven/database-schema'
import BaseButton from '@/components/base/BaseButton.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'

const clubs = defineModel<Club[]>('clubs', { required: true })
const props = defineProps<{
  leagues: DatabaseDefinition['leagues']
}>()

const { t } = useI18n()
const searchTerm = ref('')
const selectedClubForTrophies = ref<Club | null>(null)

// Permite usar um estádio como casa de mais de um clube facilmente
const uniqueStadiums = computed(() => {
  const set = new Set<string>()
  for (const c of clubs.value) {
    if (c.stadium?.name) set.add(c.stadium.name)
  }
  return Array.from(set)
})

const filteredClubs = computed(() => {
  const term = searchTerm.value.toLowerCase().trim()
  if (!term) return clubs.value
  return clubs.value.filter(
    (c) =>
      c.name.toLowerCase().includes(term) ||
      c.shortName.toLowerCase().includes(term) ||
      c.id.toLowerCase().includes(term) ||
      (c.stadium?.name && c.stadium.name.toLowerCase().includes(term)),
  )
})

function updateSponsor(club: Club, key: 'master' | 'kitSupplier' | 'sleeve' | 'back', event: Event) {
  const val = (event.target as HTMLInputElement).value
  if (!club.kitSponsors) {
    club.kitSponsors = {}
  }
  club.kitSponsors[key] = val
}

function openTrophiesModal(club: Club) {
  if (!club.trophies) club.trophies = []
  selectedClubForTrophies.value = club
}

function addTrophy(club: Club) {
  if (!club.trophies) club.trophies = []
  club.trophies.push({
    id: `trophy-${Date.now()}`,
    name: 'Campeonato Nacional',
    year: 2025,
  })
}

function removeTrophy(club: Club, index: number) {
  club.trophies?.splice(index, 1)
}

function addClub() {
  const newId = `clube-${Date.now()}`
  const club: Club = {
    id: newId,
    name: 'Novo Clube',
    shortName: 'NCB',
    countryCode: 'BRA',
    competitionId: props.leagues[0]?.id || '',
    gender: 'male',
    reputation: 65,
    headCoachName: 'Treinador Padrão',
    kitSponsors: {
      kitSupplier: 'Nike',
      master: 'Patrocinador Master',
      sleeve: 'Manga Express',
      back: 'Seguros SA',
    },
    finances: {
      balance: 1000000,
      weeklyWage: 0,
      transferBudget: 500000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: {
      name: 'Estádio Municipal',
      capacity: 25000,
      pitchQuality: 'good',
    },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
    trophies: [],
  }
  clubs.value = [club, ...clubs.value]
}

function removeClub(clubId: string) {
  clubs.value = clubs.value.filter((c) => c.id !== clubId)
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
.search-input {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
  width: 200px;
}
.input-inline,
.select-inline {
  padding: 4px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
</style>
