<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      @mousedown.self="closeFromOutside"
    >
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
        class="w-full max-h-full overflow-y-auto bg-surface-container-low rounded-xl border border-outline-variant/20 shadow-2xl p-5 flex flex-col gap-4 outline-none"
        :class="wide ? 'max-w-4xl' : 'max-w-lg'"
        @keydown.esc="$emit('close')"
      >
        <header class="flex items-start justify-between gap-3">
          <div>
            <h2 class="font-headline-sm text-lg text-on-surface">{{ title }}</h2>
            <p v-if="subtitle" class="text-xs text-on-surface-variant">{{ subtitle }}</p>
          </div>
          <button
            type="button"
            class="material-symbols-outlined text-[20px] text-on-surface-variant hover:text-on-surface cursor-pointer"
            :aria-label="t('common.close')"
            @click="$emit('close')"
          >
            close
          </button>
        </header>
        <slot />
        <footer v-if="$slots['footer']" class="flex flex-wrap justify-end gap-2">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{ title: string; subtitle?: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const panel = ref<HTMLElement>()
let opener: Element | null = null

/** What was typed is not lost by a click that missed the panel. */
function closeFromOutside() {
  if (!panel.value?.querySelector('input, select, textarea')) emit('close')
}

onMounted(() => {
  opener = document.activeElement
  panel.value?.focus()
})
onBeforeUnmount(() => {
  if (opener instanceof HTMLElement) opener.focus()
})
</script>
