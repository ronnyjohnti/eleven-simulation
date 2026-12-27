<template>
  <button
    type="button"
    class="w-full border-2 border-dashed border-outline-variant/40 rounded-xl p-6 flex flex-col items-center gap-2 text-sm text-on-surface-variant hover:border-primary hover:text-on-surface transition-colors cursor-pointer"
    @click="input?.click()"
    @dragover.prevent
    @drop.prevent="choose($event.dataTransfer?.files[0])"
  >
    <slot>
      <span class="material-symbols-outlined text-2xl">upload_file</span>
      {{ label }}
    </slot>
  </button>
  <input
    ref="input"
    type="file"
    class="hidden"
    :accept="accept"
    :aria-label="label"
    @change="choose(input?.files?.[0])"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ label: string; accept: string }>()
const emit = defineEmits<{ select: [file: File] }>()

const input = ref<HTMLInputElement>()

function choose(file: File | undefined) {
  if (file) emit('select', file)
  // Otherwise choosing the same file again would do nothing
  if (input.value) input.value.value = ''
}
</script>
