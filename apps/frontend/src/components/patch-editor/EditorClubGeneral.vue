<template>
  <div class="fields">
    <label class="field">
      {{ t('patchEditor.clubs.name') }}
      <input v-model="own.name" type="text" />
    </label>
    <label class="field">
      {{ t('patchEditor.clubs.shortName') }}
      <input v-model="own.shortName" type="text" maxlength="5" />
    </label>
    <EditorId type="club" :id="club.id" @renamed="$emit('renamed', $event)" />
    <EditorCountry v-model="own.countryCode" />
    <div v-if="countryIso2(club.countryCode) === 'br'" class="field">
      {{ t('patchEditor.clubs.state') }}
      <StateSelector v-model="own.state" />
    </div>
    <label class="field">
      {{ t('patchEditor.fields.league') }}
      <select v-model="own.competitionId">
        <option v-if="!isInLeague" :value="club.competitionId">
          {{ t('patchEditor.fields.noLeague') }}
        </option>
        <option v-else value="">{{ t('patchEditor.fields.noLeague') }}</option>
        <option v-for="league in leagues" :key="league.id" :value="league.id">
          {{ league.name }}
        </option>
      </select>
    </label>
    <EditorNumber
      v-model="own.reputation"
      :label="t('patchEditor.cups.reputation')"
      :min="1"
      :max="100"
      required
    />
    <label class="field">
      {{ t('patchEditor.fields.coachName') }}
      <input v-model="own.headCoachName" type="text" />
    </label>
    <label v-for="color in COLORS" :key="color" class="field">
      {{ t(`patchEditor.clubs.colors.${color}`) }}
      <input
        :value="club.colors?.[color] ?? '#27272a'"
        type="color"
        class="h-9 !p-1.5 cursor-pointer"
        @change="setColor(color, ($event.target as HTMLInputElement).value)"
      />
    </label>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { countryIso2 } from '@/utils/countries'
import EditorCountry from './EditorCountry.vue'
import EditorId from './EditorId.vue'
import EditorNumber from './EditorNumber.vue'
import StateSelector from './StateSelector.vue'

const COLORS = ['primary', 'secondary'] as const

const props = defineProps<{ club: EditorClub }>()
defineEmits<{ renamed: [id: string] }>()

const { t } = useI18n()
const { leagues } = usePatchEditorContext()

// The club is part of the open patch, which the editor changes in place
const own = computed(() => props.club)
/** The ones that only play a cup have its id here. */
const isInLeague = computed(() => leagues.value.some(({ id }) => id === props.club.competitionId))

function setColor(color: (typeof COLORS)[number], value: string) {
  const { primary = '#27272a', secondary = '#52525b' } = props.club.colors ?? {}
  own.value.colors = { primary, secondary, [color]: value }
}
</script>

<style scoped src="./editor-fields.css"></style>
