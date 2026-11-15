<template>
  <div class="base-table overflow-x-auto">
    <table class="w-full text-left">
      <slot />
    </table>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  striped?: boolean
}>()
</script>
