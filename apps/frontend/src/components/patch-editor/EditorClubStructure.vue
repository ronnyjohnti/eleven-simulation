<template>
  <div class="flex flex-col gap-6">
    <EditorBlock :title="t('patchEditor.clubTabs.structure')">
      <div class="fields">
        <EditorNumber
          v-model="own.youthAcademy.level"
          :label="t('patchEditor.structure.academy')"
          :min="1"
          :max="20"
          required
        />
        <EditorNumber
          :model-value="club.trainingCenter?.level"
          :label="t('patchEditor.structure.trainingCenter')"
          :min="1"
          :max="20"
          :placeholder="t('patchEditor.structure.byReputation')"
          @update:model-value="
            assignOptional(own, 'trainingCenter', $event ? { level: $event } : undefined)
          "
        />
      </div>
    </EditorBlock>
    <EditorBlock :title="t('patchEditor.structure.market')">
      <div class="fields">
        <label class="field">
          {{ t('patchEditor.structure.profile') }}
          <select v-model="own.aiProfile.type">
            <option v-for="type in PROFILES" :key="type" :value="type">
              {{ t(`patchEditor.structure.profiles.${type}`) }}
            </option>
          </select>
        </label>
        <EditorNumber
          v-model="own.aiProfile.spendingAggression"
          :label="t('patchEditor.structure.spending')"
          :max="100"
          required
        />
        <EditorNumber
          v-model="own.aiProfile.youthFocus"
          :label="t('patchEditor.structure.youthFocus')"
          :max="100"
          required
        />
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClubAIProfile } from '@eleven/shared-types'
import type { EditorClub } from '@/composables/usePatchEditor'
import { assignOptional } from '@/utils/optional'
import EditorBlock from './EditorBlock.vue'
import EditorNumber from './EditorNumber.vue'

const PROFILES: ClubAIProfile['type'][] = [
  'buyer',
  'seller',
  'developer',
  'opportunist',
  'neutral',
]

const props = defineProps<{ club: EditorClub }>()

const { t } = useI18n()
const own = computed(() => props.club)
</script>

<style scoped src="./editor-fields.css"></style>
