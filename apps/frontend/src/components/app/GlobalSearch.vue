<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-[70] flex justify-center items-start p-4 pt-[12vh] bg-black/60 backdrop-blur-sm"
      @mousedown.self="$emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="t('globalSearch.title')"
        class="w-full max-w-2xl max-h-[70vh] flex flex-col overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-low shadow-2xl"
      >
        <label class="flex items-center gap-3 px-4 py-3 border-b border-outline-variant/30">
          <span class="material-symbols-outlined text-primary">search</span>
          <input
            ref="input"
            v-model="search"
            type="text"
            role="combobox"
            autocomplete="off"
            aria-expanded="true"
            :aria-controls="listId"
            :aria-activedescendant="hits.length ? `${listId}-${active}` : undefined"
            :aria-label="t('globalSearch.placeholder')"
            :placeholder="t('globalSearch.placeholder')"
            class="flex-1 bg-transparent text-lg text-on-surface outline-none"
            @keydown="onKey"
          />
        </label>

        <ul
          v-if="hits.length > 0"
          :id="listId"
          ref="list"
          role="listbox"
          :aria-label="t('globalSearch.title')"
          class="overflow-y-auto py-1"
        >
          <template v-for="(hit, index) in hits" :key="`${hit.kind}-${hit.id}`">
            <li
              v-if="hit.kind !== hits[index - 1]?.kind"
              role="presentation"
              class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-on-surface-variant"
            >
              {{ t(`globalSearch.groups.${hit.kind}`) }}
            </li>
            <li
              :id="`${listId}-${index}`"
              role="option"
              :aria-selected="index === active"
              class="flex items-center gap-3 px-4 py-2 text-sm text-on-surface cursor-pointer"
              :class="{ 'bg-surface-container-highest': index === active }"
              @mousemove="active = index"
              @click="open(hit)"
            >
              <template v-if="hit.kind === 'clubs'">
                <ClubCrest :club="hit.club" :club-id="hit.id" :size="24" />
                <span class="truncate font-semibold">{{ hit.club.name }}</span>
                <span v-if="hit.club.countryCode" :class="DETAIL">
                  {{ countryName(hit.club.countryCode) }}
                  <CountryFlag :country="hit.club.countryCode" size="small" />
                </span>
              </template>
              <template v-else-if="hit.kind === 'players'">
                <PlayerCell :player="hit.player" :linked="false" />
                <span :class="DETAIL">
                  {{ hit.clubName || t(hit.player.retired ? 'player.retired' : 'player.freeAgent') }}
                  <ClubCrest v-if="hit.player.clubId" :club-id="hit.player.clubId" :size="20" />
                </span>
              </template>
              <template v-else>
                <span class="material-symbols-outlined text-tertiary-container">emoji_events</span>
                <span class="truncate font-semibold">{{ hit.competition.name }}</span>
              </template>
            </li>
          </template>
        </ul>

        <p v-if="message" class="px-4 py-4 text-sm text-on-surface-variant" role="status">
          {{ message }}
        </p>
        <p
          class="mt-auto px-4 py-2 border-t border-outline-variant/30 text-[11px] text-on-surface-variant"
        >
          {{ t('globalSearch.keys') }}
        </p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import { useCountryName } from '@/composables/useCountryName'
import { useGlobalSearch, type SearchHit } from '@/composables/useGlobalSearch'

const DETAIL =
  'ml-auto pl-3 flex items-center gap-1.5 text-[11px] text-on-surface-variant whitespace-nowrap'

/** Finds any club, player or competition of the career and opens its screen. */
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const router = useRouter()
const countryName = useCountryName()
const { search, hits, isLoading, isTooShort, load } = useGlobalSearch()
const listId = useId()
const input = ref<HTMLInputElement>()
const list = ref<HTMLUListElement>()
const active = ref(0)
let opener: Element | null = null

watch(search, () => (active.value = 0))

const message = computed(() => {
  if (isTooShort.value) return t('globalSearch.hint')
  if (hits.value.length > 0) return ''
  return isLoading.value
    ? t('globalSearch.loading')
    : t('globalSearch.empty', { term: search.value.trim() })
})

function open(hit: SearchHit) {
  emit('close')
  void router.push(
    hit.kind === 'competitions'
      ? { name: 'competitions', query: { id: hit.id } }
      : { name: hit.kind === 'clubs' ? 'club' : 'player', params: { id: hit.id } },
  )
}

async function move(step: number) {
  const count = hits.value.length
  if (count === 0) return
  active.value = (active.value + step + count) % count
  await nextTick()
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
}

function onKey(event: KeyboardEvent) {
  const hit = hits.value[active.value]
  if (event.key === 'ArrowDown') void move(1)
  else if (event.key === 'ArrowUp') void move(-1)
  else if (event.key === 'Enter' && hit) open(hit)
  else if (event.key === 'Escape') emit('close')
  // The focus stays in the field while the window is open
  else if (event.key !== 'Tab') return
  event.preventDefault()
  event.stopPropagation()
}

onMounted(() => {
  opener = document.activeElement
  input.value?.focus()
  void load()
})
onBeforeUnmount(() => {
  if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
})
</script>
