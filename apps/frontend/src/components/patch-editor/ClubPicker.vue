<template>
  <div class="field">
    <span :id="labelId">{{ label }} ({{ modelValue.length }})</span>
    <ul v-if="modelValue.length" class="flex flex-wrap gap-1.5" :aria-labelledby="labelId">
      <li
        v-for="club in chosen"
        :key="club.id"
        class="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg text-xs"
        :class="
          club.isKnown ? 'bg-surface-container-high text-on-surface' : 'bg-error/10 text-error'
        "
        :title="club.isKnown ? club.id : t('patchEditor.picker.unknown', { id: club.id })"
      >
        <ClubCrest
          :club-id="club.id"
          :initials="club.shortName"
          :size="18"
          :preview-url="imageUrl('club', club.id)"
        />
        {{ club.name }}
        <button
          type="button"
          class="material-symbols-outlined text-[14px] p-0.5 rounded hover:text-error cursor-pointer"
          :aria-label="t('patchEditor.picker.remove', { club: club.name })"
          @click="$emit('update:modelValue', modelValue.filter((id) => id !== club.id))"
        >
          close
        </button>
      </li>
    </ul>
    <div class="flex flex-wrap items-center gap-2">
      <div class="w-72 max-w-full">
        <ClubSelector
          :label="t('patchEditor.picker.addTo', { list: label })"
          :placeholder="t('patchEditor.picker.add')"
          :except="modelValue"
          :without-guests="withoutGuests"
          @update:model-value="$emit('update:modelValue', [...modelValue, $event])"
        />
      </div>
      <RowButton icon="travel_explore" @click="isChoosing = true">
        {{ t('patchEditor.region.open') }}
      </RowButton>
    </div>
    <RegionClubsDialog
      v-if="isChoosing"
      :title="label"
      :except="modelValue"
      :without-guests="withoutGuests"
      @close="isChoosing = false"
      @add="add"
    />
    <span v-if="hint" class="hint">{{ hint }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import ClubCrest from '@/components/app/ClubCrest.vue'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import ClubSelector from './ClubSelector.vue'
import RegionClubsDialog from './RegionClubsDialog.vue'

const props = defineProps<{
  label: string
  modelValue: string[]
  hint?: string | undefined
  withoutGuests?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [ids: string[]] }>()

const { t } = useI18n()
const { clubsById, imageUrl } = usePatchEditorContext()
const labelId = useId()
const isChoosing = ref(false)

function add(ids: string[]) {
  isChoosing.value = false
  emit('update:modelValue', [...props.modelValue, ...ids])
}

const chosen = computed(() =>
  props.modelValue.map((id) => {
    const club = clubsById.value.get(id)
    return { id, name: club?.name ?? id, shortName: club?.shortName ?? '?', isKnown: Boolean(club) }
  }),
)
</script>

<style scoped src="./editor-fields.css"></style>
