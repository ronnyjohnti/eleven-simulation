<template>
  <header class="flex flex-wrap items-center gap-4">
    <ClubCrest v-if="club" :club="club" :club-id="club.id" :size="44" />
    <div class="min-w-0">
      <h1 class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight font-semibold">
        {{ title }}
      </h1>
      <p v-if="club || subtitle" class="text-sm text-on-surface-variant">
        {{ subtitle ?? club?.name }}
      </p>
    </div>
    <div v-if="$slots['action']" class="ml-auto flex flex-wrap items-center gap-3">
      <slot name="action" />
    </div>
  </header>
</template>

<script setup lang="ts">
import type { Club } from '@eleven/shared-types'
import ClubCrest from './ClubCrest.vue'

defineProps<{ title: string; club?: Club | null; subtitle?: string }>()
</script>
