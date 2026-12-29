<template>
  <!-- eslint-disable-next-line prettier/prettier -->
  <span class="whitespace-pre-line"><template v-for="(part, index) in parts" :key="index"><template v-if="typeof part === 'string'">{{ part }}</template><RouterLink v-else :to="entityRoute(part)" class="font-semibold text-primary hover:underline">{{ part.name }}</RouterLink></template></span>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { TextPart } from '@/utils/gameText'
import { entityRoute } from '@/utils/inboxMessages'

/** A text of a message, with links to who it names. */
defineProps<{ parts: TextPart[] }>()
</script>
