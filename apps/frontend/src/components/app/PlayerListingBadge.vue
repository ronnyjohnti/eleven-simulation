<template>
  <span
    v-for="kind in listedFor"
    :key="kind"
    class="px-1.5 py-0.2 rounded bg-secondary/20 text-secondary font-label-xs text-[9px] uppercase tracking-wider font-bold shrink-0"
  >
    {{ t(`player.listing.badges.${kind}`) }}
  </span>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PlayerListing } from '@eleven/shared-types'

defineProps<{ listedFor?: PlayerListing[] | undefined }>()

const { t } = useI18n()
</script>
