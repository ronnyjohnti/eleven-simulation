<template>
  <div class="flex flex-col gap-3">
    <p class="text-xs text-on-surface-variant">{{ t('patchEditor.cups.guestsHint') }}</p>
    <div v-if="guests?.length" class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="text-xs text-on-surface-variant">
          <tr>
            <th class="p-1.5 font-medium">{{ t('patchEditor.fields.crest') }}</th>
            <th v-for="column in COLUMNS" :key="column.key" class="p-1.5 font-medium">
              {{ t(`patchEditor.cups.${column.label}`) }}
            </th>
            <th class="p-1.5 font-medium">{{ t('patchEditor.clubs.state') }}</th>
            <th class="p-1.5 font-medium">{{ t('patchEditor.cups.reputation') }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="(guest, index) in guests" :key="index">
            <td class="p-1.5"><EditorImage type="club" :image-id="guest.id" :name="guest.name" /></td>
            <td v-for="column in COLUMNS" :key="column.key" class="p-1.5" :class="column.width">
              <input
                v-model.lazy="guest[column.key]"
                type="text"
                :aria-label="t(`patchEditor.cups.${column.label}`)"
              />
            </td>
            <td class="p-1.5 min-w-40"><StateSelector v-model="guest.state" /></td>
            <td class="p-1.5 w-24">
              <input
                v-model.number="guest.reputation"
                type="number"
                min="0"
                max="100"
                :aria-label="t('patchEditor.cups.reputation')"
              />
            </td>
            <td class="p-1.5 text-right">
              <RowButton
                icon="close"
                tone="danger"
                :aria-label="t('patchEditor.cups.removeGuest', { club: guest.name })"
                @click="guests?.splice(index, 1)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div>
      <RowButton icon="add" @click="addGuest">{{ t('patchEditor.cups.addGuest') }}</RowButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CupGuestClub } from '@eleven/shared-types'
import RowButton from '@/components/app/RowButton.vue'
import EditorImage from './EditorImage.vue'
import StateSelector from './StateSelector.vue'

const COLUMNS = [
  { key: 'name', label: 'guestName', width: 'min-w-40' },
  { key: 'shortName', label: 'shortName', width: 'w-24' },
  { key: 'id', label: 'guestId', width: 'min-w-36' },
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

<style scoped src="./editor-fields.css"></style>
