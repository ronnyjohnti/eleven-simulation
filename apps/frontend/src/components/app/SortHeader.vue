<template>
  <th
    :aria-sort="active ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'"
    class="cursor-pointer hover:text-on-surface"
    @click="$emit('toggle', column)"
  >
    <button
      type="button"
      class="relative uppercase cursor-pointer whitespace-nowrap"
      :class="{ 'text-primary': active }"
    >
      <slot />
      <span v-if="active" class="absolute left-full ml-0.5" aria-hidden="true">
        {{ sort.order === 'asc' ? '↑' : '↓' }}
      </span>
    </button>
  </th>
</template>

<script setup lang="ts" generic="K extends string">
import { computed } from 'vue'

/** Header of a table column that orders the rows when clicked. */
const props = defineProps<{ column: K; sort: { key: K; order: 'asc' | 'desc' } }>()
defineEmits<{ toggle: [column: K] }>()

const active = computed(() => props.sort.key === props.column)
</script>
