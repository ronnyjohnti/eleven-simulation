<template>
  <div class="flex flex-col gap-6">
    <EditorBlock :title="t('patchEditor.cups.titlePrizes')">
      <div class="fields">
        <EditorNumber
          v-for="prize in ['champion', 'runnerUp'] as const"
          :key="prize"
          :label="t(`patchEditor.cups.${prize}Prize`, { currency })"
          :model-value="cup.prizes?.[prize]"
          :step="100000"
          placeholder="0"
          @update:model-value="own.prizes = { ...cup.prizes, [prize]: $event ?? 0 }"
        />
      </div>
    </EditorBlock>
    <EditorBlock
      :title="t('patchEditor.cups.phasePrizes', { currency })"
      :hint="t('patchEditor.cups.phasePrizesHint')"
    >
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-xs text-on-surface-variant">
            <tr>
              <th class="py-1 pr-3 font-medium">{{ t('patchEditor.cups.phase') }}</th>
              <th v-for="prize in PRIZES" :key="prize" class="py-1 pr-3 font-medium">
                {{ t(`patchEditor.cups.${prize}`) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(phase, index) in own.phases"
              :key="index"
              class="border-t border-outline-variant/15"
            >
              <th class="py-2 pr-3 font-medium text-on-surface whitespace-nowrap">
                {{ index + 1 }}. {{ phaseName(t, cup.phases, index + 1) }}
              </th>
              <td v-for="prize in PRIZES" :key="prize" class="py-2 pr-3 min-w-32">
                <input
                  v-if="prize === 'prize' || phaseKind(phase) !== 'knockout'"
                  :value="phase[prize] ?? ''"
                  type="number"
                  min="0"
                  step="50000"
                  placeholder="0"
                  :aria-label="`${t(`patchEditor.cups.${prize}`)}: ${phaseName(t, cup.phases, index + 1)}`"
                  @change="setPrize(phase, prize, $event)"
                />
                <span v-else class="text-on-surface-variant">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </EditorBlock>
    <EditorDeals
      :model-value="cup.deals"
      :currency="currency"
      :roles="['title', 'partner', 'tv']"
      @update:model-value="assignOptional(own, 'deals', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupPhase } from '@eleven/shared-types'
import { currencyOfCountry, phaseKind } from '@eleven/simulation-engine'
import { phaseName } from '@/utils/cupText'
import { currencySymbol } from '@/utils/money'
import { assignOptional } from '@/utils/optional'
import EditorBlock from './EditorBlock.vue'
import EditorDeals from './EditorDeals.vue'
import EditorNumber from './EditorNumber.vue'

/** Matches of a table also pay by result. */
const PRIZES = ['prize', 'winPrize', 'drawPrize'] as const

const props = defineProps<{ cup: CupDefinition }>()

const { t } = useI18n()
const own = computed(() => props.cup)
const currency = computed(() =>
  currencySymbol(props.cup.currency ?? currencyOfCountry(props.cup.country)),
)

function setPrize(phase: CupPhase, prize: (typeof PRIZES)[number], event: Event) {
  const amount = Number((event.target as HTMLInputElement).value)
  assignOptional(phase, prize, amount > 0 ? amount : undefined)
}
</script>

<style scoped src="./editor-fields.css"></style>
