<template>
  <SearchSelector
    :label="label"
    :options="options"
    :model-value="modelValue"
    :placeholder="placeholder"
    :clear-label="clearLabel"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #icon="{ option }">
      <ClubCrest v-if="option.club" :club="option.club" :club-id="option.id" :size="20" />
      <span v-else class="material-symbols-outlined text-[18px] text-on-surface-variant">
        person_off
      </span>
    </template>
    <template #detail="{ option }">
      <span v-if="option.club?.countryCode" class="flex items-center gap-1.5 text-[11px]">
        {{ countryName(option.club.countryCode) }}
        <CountryFlag :country="option.club.countryCode" size="small" />
      </span>
    </template>
  </SearchSelector>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Club } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { useCountryName } from '@/composables/useCountryName'
import type { SearchOption } from '@/utils/searchOptions'

interface ClubOption extends SearchOption {
  club?: Club
}

/** Chooses a club of the career by its name or country, seeing the crest and the country. */
const props = defineProps<{
  label: string
  clubs: Club[]
  modelValue: string
  placeholder?: string
  /** With it, the choice can be taken out. */
  clearLabel?: string
  /** Choices that are not clubs, such as the players without one, before the others. */
  others?: SearchOption[]
}>()
defineEmits<{ 'update:modelValue': [id: string] }>()

const countryName = useCountryName()
const options = computed<ClubOption[]>(() => [
  ...(props.others ?? []),
  ...props.clubs
    .map((club) => ({
      id: club.id,
      name: club.name,
      club,
      ...(club.countryCode ? { keywords: countryName(club.countryCode) } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
])
</script>
