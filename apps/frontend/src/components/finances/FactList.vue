<template>
  <dl class="flex flex-col text-sm">
    <div
      v-for="fact in facts"
      :key="fact.label"
      class="flex justify-between gap-3 py-2 border-b border-outline-variant/10 last:border-b-0"
    >
      <dt class="text-on-surface-variant">{{ fact.label }}</dt>
      <dd class="text-on-surface text-right font-semibold">{{ fact.value }}</dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
defineProps<{ facts: { label: string; value: string }[] }>()
</script>
