<template>
  <div ref="root" class="relative flex" @keydown.esc="close" @focusout="closeWhenLeft">
    <button
      ref="toggle"
      type="button"
      class="px-1.5 rounded-r-xl bg-primary-container text-on-primary-container border-l border-on-primary/30 hover:brightness-110 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-label="t('topHeader.moreOptions')"
      :title="t('topHeader.moreOptions')"
      :disabled="disabled"
      @click="isOpen = !isOpen"
    >
      <span
        class="material-symbols-outlined text-[20px] transition-transform"
        :class="{ 'rotate-180': isOpen }"
      >
        arrow_drop_down
      </span>
    </button>
    <div
      v-if="isOpen"
      role="menu"
      class="absolute right-0 top-full mt-2 z-40 w-72 max-w-[calc(100vw-2rem)] p-1.5 rounded-xl bg-surface-container-low border border-outline-variant/30 shadow-2xl"
    >
      <button
        type="button"
        role="menuitem"
        class="w-full flex items-start gap-2.5 p-2.5 rounded-lg text-left hover:bg-surface-container-high cursor-pointer"
        :aria-label="t('match.instantResult')"
        @click="choose"
      >
        <span class="material-symbols-outlined text-[20px] text-primary">bolt</span>
        <span>
          <span class="block text-sm font-semibold text-on-surface">
            {{ t('match.instantResult') }}
          </span>
          <span class="block text-xs text-on-surface-variant">
            {{ t('match.instantResultHint') }}
          </span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** The other ways to go on, at the side of the button that advances the time. */
defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ 'instant-result': [] }>()

const { t } = useI18n()
const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const isOpen = ref(false)

function close() {
  isOpen.value = false
  toggle.value?.focus()
}
function choose() {
  isOpen.value = false
  emit('instant-result')
}
function closeWhenLeft({ relatedTarget }: FocusEvent) {
  if (relatedTarget instanceof Node && !root.value?.contains(relatedTarget)) isOpen.value = false
}
function closeFromOutside({ target }: PointerEvent) {
  if (target instanceof Node && !root.value?.contains(target)) isOpen.value = false
}
onMounted(() => document.addEventListener('pointerdown', closeFromOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeFromOutside))
</script>
