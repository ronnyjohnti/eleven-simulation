<template>
  <details>
    <summary class="cursor-pointer font-semibold text-sm text-on-surface">
      {{ t('patchEditor.cups.guests') }} ({{ guests?.length ?? 0 }})
    </summary>
    <p class="my-2 text-xs text-on-surface-variant">{{ t('patchEditor.cups.guestsHint') }}</p>
    <div class="overflow-x-auto">
      <table v-if="guests?.length" class="w-full text-left text-sm">
        <thead class="text-xs text-on-surface-variant">
          <tr>
            <th v-for="column in COLUMNS" :key="column.key" class="p-1">
              {{ t(`patchEditor.cups.${column.label}`) }}
            </th>
            <th class="p-1">{{ t('patchEditor.cups.reputation') }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="(guest, index) in guests" :key="index">
            <td v-for="column in COLUMNS" :key="column.key" class="p-1">
              <input
                v-model="guest[column.key]"
                type="text"
                :aria-label="t(`patchEditor.cups.${column.label}`)"
              />
            </td>
            <td class="p-1 w-24">
              <input
                v-model.number="guest.reputation"
                type="number"
                min="0"
                max="100"
                :aria-label="t('patchEditor.cups.reputation')"
              />
            </td>
            <td class="p-1 text-right">
              <BaseButton
                variant="ghost"
                radius="control"
                :aria-label="t('patchEditor.cups.removeGuest', { club: guest.name })"
                @click="guests?.splice(index, 1)"
              >
                ✕
              </BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <BaseButton class="mt-2" variant="ghost" radius="control" @click="addGuest">
      + {{ t('patchEditor.cups.addGuest') }}
    </BaseButton>
  </details>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CupGuestClub } from '@eleven/shared-types'
import BaseButton from '@/components/base/BaseButton.vue'

const COLUMNS = [
  { key: 'id', label: 'guestId' },
  { key: 'name', label: 'guestName' },
  { key: 'shortName', label: 'shortName' },
  { key: 'state', label: 'state' },
] as const

const guests = defineModel<CupGuestClub[] | undefined>('guests', { required: true })

const { t } = useI18n()

function addGuest() {
  const name = t('patchEditor.cups.newGuest')
  guests.value = [
    ...(guests.value ?? []),
    { id: `club-${Date.now()}`, name, shortName: 'NEW', reputation: 45 },
  ]
}
</script>

<style scoped src="./cup-fields.css"></style>
