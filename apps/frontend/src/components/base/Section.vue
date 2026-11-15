<template>
  <section class="section">
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{
  gap?: string
}>()
</script>

<style scoped>
.section {
  display: flex;
  flex-direction: column;
  gap: var(--gap);
  padding-block: var(--section-padding);
}
.section:where(:first-child) {
  padding-top: 0;
}
</style>
