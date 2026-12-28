<template>
  <ul v-if="entries?.length" class="flex flex-col gap-1.5">
    <li v-for="(entry, i) in entries" :key="i" class="rounded-lg bg-surface-container">
      <div class="flex items-center gap-2 pl-3 pr-1.5 py-1.5">
        <button
          type="button"
          class="flex-1 min-w-0 flex items-center gap-2 text-left text-sm text-on-surface cursor-pointer"
          :aria-expanded="openIndex === i"
          @click="openIndex = openIndex === i ? -1 : i"
        >
          <span class="material-symbols-outlined text-[18px] text-on-surface-variant">
            {{ ICONS[entry.from] }}
          </span>
          <span class="truncate">{{ entryText(entry) }}</span>
          <span class="material-symbols-outlined text-[18px] text-on-surface-variant ml-auto">
            {{ openIndex === i ? 'expand_less' : 'edit' }}
          </span>
        </button>
        <button
          type="button"
          class="material-symbols-outlined text-[18px] p-1.5 rounded text-on-surface-variant hover:text-error cursor-pointer"
          :aria-label="t('patchEditor.cups.removeEntry')"
          @click="remove(i)"
        >
          close
        </button>
      </div>
      <EditorCupEntryFields
        v-if="openIndex === i"
        class="px-3 pb-3 pt-1"
        :entry="entry"
        @replace="entries?.splice(i, 1, $event)"
      />
    </li>
  </ul>
  <div>
    <RowButton icon="add" @click="add">{{ t('patchEditor.cups.addEntry') }}</RowButton>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupEntry } from '@eleven/shared-types'
import RowButton from '@/components/app/RowButton.vue'
import { useEntryText } from '@/composables/useEntryText'
import EditorCupEntryFields from './EditorCupEntryFields.vue'

const ICONS: Record<CupEntry['from'], string> = {
  league: 'format_list_numbered',
  ranking: 'trending_up',
  winners: 'military_tech',
  cup: 'emoji_events',
  champions: 'stars',
  cupPhase: 'move_down',
  clubs: 'shield',
}

const entries = defineModel<CupEntry[] | undefined>('entries', { required: true })

const { t } = useI18n()
const entryText = useEntryText()
const openIndex = ref(-1)

function add() {
  entries.value = [...(entries.value ?? []), { from: 'ranking', clubs: 2 }]
  openIndex.value = entries.value.length - 1
}

function remove(index: number) {
  entries.value?.splice(index, 1)
  openIndex.value = -1
}
</script>
