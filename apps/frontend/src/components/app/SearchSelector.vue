<template>
  <button
    ref="trigger"
    type="button"
    class="w-full min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] text-left text-[13px] text-[var(--color-text)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    aria-haspopup="listbox"
    :aria-expanded="isOpen"
    :aria-label="`${label}: ${selected?.name ?? (modelValue || placeholder)}`"
    :disabled="disabled"
    @click="toggle"
  >
    <slot v-if="selected" name="icon" :option="selected" />
    <span
      class="flex-1 truncate"
      :class="{ 'text-[var(--color-text-secondary)]': !selected && !modelValue }"
    >
      {{ selected?.name ?? (modelValue || placeholder) }}
    </span>
    <span class="material-symbols-outlined text-[16px] text-[var(--color-text-secondary)]">
      expand_more
    </span>
  </button>

  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-[60]" @click="close" @wheel="close">
      <div
        class="absolute flex flex-col rounded-lg border border-outline-variant/30 bg-surface-container shadow-2xl overflow-hidden"
        :style="position"
        @click.stop
        @wheel.stop
      >
        <input
          ref="input"
          v-model="search"
          type="text"
          role="combobox"
          autocomplete="off"
          aria-expanded="true"
          :aria-controls="listId"
          :aria-activedescendant="results.length ? `${listId}-${active}` : undefined"
          :aria-label="t('searchSelector.search', { list: label })"
          :placeholder="t('searchSelector.placeholder')"
          class="m-2 px-2.5 py-2 rounded-md border border-outline-variant/30 bg-surface-container-low text-sm text-on-surface outline-none focus:border-primary"
          @keydown="onKey"
        />
        <ul :id="listId" ref="list" role="listbox" :aria-label="label" class="overflow-y-auto pb-1">
          <li
            v-for="(option, index) in results"
            :id="`${listId}-${index}`"
            :key="option.id"
            role="option"
            :aria-selected="option.id === selected?.id"
            class="flex items-center gap-2.5 px-3 py-2 text-sm text-on-surface cursor-pointer"
            :class="{ 'bg-surface-container-highest': index === active }"
            @mousemove="active = index"
            @click="choose(option)"
          >
            <slot name="icon" :option="option" />
            <span class="truncate">{{ option.name }}</span>
            <span class="ml-auto pl-2 text-[11px] text-on-surface-variant shrink-0">
              <slot name="detail" :option="option">
                <span class="font-data-mono">{{ option.id }}</span>
              </slot>
            </span>
          </li>
        </ul>
        <p v-if="results.length === 0" class="px-3 pb-3 text-xs text-on-surface-variant">
          {{ t('searchSelector.empty') }}
        </p>
        <button
          v-if="clearLabel && modelValue"
          type="button"
          class="px-3 py-2 border-t border-outline-variant/20 text-left text-xs font-semibold text-primary hover:bg-surface-container-highest cursor-pointer"
          @click="setValue('')"
        >
          {{ clearLabel }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts" generic="Option extends SearchOption">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { searchOptions, type SearchOption } from '@/utils/searchOptions'

const PANEL_HEIGHT = 340
const PANEL_WIDTH = 280
const MARGIN = 8

const props = withDefaults(
  defineProps<{
    label: string
    options: Option[]
    modelValue?: string | null | undefined
    /** Option shown as chosen when it is not the one with the id of the value. */
    selectedId?: string | undefined
    placeholder?: string | undefined
    /** With it, the value can be taken out. */
    clearLabel?: string | undefined
    disabled?: boolean
  }>(),
  {
    modelValue: '',
    selectedId: undefined,
    placeholder: '',
    clearLabel: undefined,
    disabled: false,
  },
)
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
defineSlots<{
  icon?: (props: { option: Option }) => unknown
  /** At the end of each option; without it, the id. */
  detail?: (props: { option: Option }) => unknown
}>()

const { t } = useI18n()
const listId = useId()
const trigger = ref<HTMLButtonElement>()
const input = ref<HTMLInputElement>()
const list = ref<HTMLUListElement>()
const isOpen = ref(false)
const search = ref('')
const active = ref(0)
const position = ref<Record<string, string>>({})

const selected = computed(() => {
  const id = props.selectedId ?? props.modelValue
  return id ? props.options.find((option) => option.id === id) : undefined
})
const results = computed(() => (isOpen.value ? searchOptions(props.options, search.value) : []))
watch(search, () => (active.value = 0))

/** Beside the field and inside the window, even when the field is in a table that scrolls. */
function place() {
  const box = trigger.value?.getBoundingClientRect()
  if (!box) return
  const width = Math.min(Math.max(box.width, PANEL_WIDTH), window.innerWidth - 2 * MARGIN)
  const left = Math.max(MARGIN, Math.min(box.left, window.innerWidth - width - MARGIN))
  const below = window.innerHeight - box.bottom - MARGIN
  const above = box.top - MARGIN
  const goesUp = below < PANEL_HEIGHT && above > below
  position.value = {
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${Math.min(PANEL_HEIGHT, goesUp ? above : below)}px`,
    ...(goesUp
      ? { bottom: `${window.innerHeight - box.top + 4}px` }
      : { top: `${box.bottom + 4}px` }),
  }
}

async function toggle() {
  if (isOpen.value) return close()
  place()
  search.value = ''
  active.value = 0
  isOpen.value = true
  window.addEventListener('resize', close)
  await nextTick()
  input.value?.focus()
}

function close() {
  if (!isOpen.value) return
  isOpen.value = false
  window.removeEventListener('resize', close)
  trigger.value?.focus({ preventScroll: true })
}
onBeforeUnmount(() => window.removeEventListener('resize', close))

function setValue(id: string) {
  emit('update:modelValue', id)
  close()
  // As a native field does, for whoever listens to a whole form
  trigger.value?.dispatchEvent(new Event('change', { bubbles: true }))
}
const choose = (option: Option) => setValue(option.id)

async function move(step: number) {
  const count = results.value.length
  if (count === 0) return
  active.value = (active.value + step + count) % count
  await nextTick()
  list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' })
}

function onKey(event: KeyboardEvent) {
  const option = results.value[active.value]
  if (event.key === 'ArrowDown') void move(1)
  else if (event.key === 'ArrowUp') void move(-1)
  else if (event.key === 'Enter' && option) choose(option)
  else if (event.key === 'Escape' || event.key === 'Tab') close()
  else return
  event.preventDefault()
  event.stopPropagation() // Escape must not close the dialog behind too
}
</script>
