<template>
  <div class="tactical-board relative w-full aspect-[3/2] bg-green-600 rounded-xl overflow-hidden border-2 border-white/20">
    <div class="absolute inset-4 border-2 border-white/60 rounded">
      <div class="absolute left-1/2 top-0 bottom-0 w-px bg-white/60 -translate-x-1/2" />
      <div class="absolute left-1/2 top-1/2 w-16 h-16 border border-white/60 rounded-full -translate-x-1/2 -translate-y-1/2" />
    </div>
    <div class="absolute inset-0 flex items-center justify-center text-white/80 text-sm">
      Tactical Board (stub)
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  formation?: string
  lineup?: unknown[]
}>()
</script>
