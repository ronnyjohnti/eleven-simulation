<template>
  <div class="page-shell">
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  narrow?: boolean
}>()
</script>

<style scoped>
.page-shell {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--card-padding);
  display: flex;
  flex-direction: column;
  gap: var(--gap);
}
.page-shell.narrow {
  max-width: 720px;
}
@media (max-width: 768px) {
  .page-shell {
    padding: var(--spacing-sm);
  }
}
</style>
