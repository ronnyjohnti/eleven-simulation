<template>
  <SearchSelector
    :model-value="modelValue"
    :label="label"
    :options="options"
    :placeholder="placeholder"
    :clear-label="emptyLabel"
    :disabled="disabled"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #icon="{ option }">
      <ClubCrest
        :club-id="option.id"
        :initials="option.shortName"
        :size="18"
        :preview-url="imageUrl('club', option.id)"
      />
    </template>
  </SearchSelector>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'

const props = withDefaults(
  defineProps<{
    label: string
    modelValue?: string | null | undefined
    placeholder?: string
    emptyLabel?: string | undefined
    /** Clubs that cannot be chosen. */
    except?: string[]
    disabled?: boolean
    withoutGuests?: boolean
  }>(),
  {
    modelValue: '',
    placeholder: '',
    emptyLabel: undefined,
    except: () => [],
    disabled: false,
    withoutGuests: false,
  },
)
defineEmits<{ 'update:modelValue': [id: string] }>()

const { clubOptions, imageUrl } = usePatchEditorContext()

const options = computed(() => {
  const except = new Set(props.except)
  return clubOptions.value.filter(
    ({ id, isGuest }) => !except.has(id) && !(isGuest && props.withoutGuests),
  )
})
</script>
