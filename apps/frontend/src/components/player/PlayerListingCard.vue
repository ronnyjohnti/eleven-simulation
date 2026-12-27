<template>
  <SectionPanel :title="t('player.listing.title')" icon="sell">
    <p class="text-xs text-on-surface-variant">{{ t('player.listing.hint') }}</p>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <BaseButton
        v-for="kind in KINDS"
        :key="kind"
        :variant="listedFor.includes(kind) ? 'primary' : 'ghost'"
        :aria-pressed="listedFor.includes(kind)"
        :disabled="busy"
        @click="toggle(kind)"
      >
        {{ t(`player.listing.${listedFor.includes(kind) ? 'listed' : 'list'}.${kind}`) }}
      </BaseButton>
    </div>
    <p v-if="error" class="text-xs text-error" role="alert">{{ error }}</p>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player, PlayerListing } from '@eleven/shared-types'
import BaseButton from '@/components/base/BaseButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText } from '@/utils/gameText'

const KINDS: PlayerListing[] = ['transfer', 'loan']

const props = defineProps<{ player: Player }>()
const emit = defineEmits<{ updated: [player: Player] }>()

const { t } = useI18n()
const transferStore = useTransferStore()
const busy = ref(false)
const error = ref('')
const listedFor = computed(() => props.player.listedFor ?? [])

async function toggle(kind: PlayerListing) {
  const next = listedFor.value.includes(kind)
    ? listedFor.value.filter((item) => item !== kind)
    : [...listedFor.value, kind]
  busy.value = true
  error.value = ''
  try {
    emit('updated', await transferStore.setPlayerListing(props.player.id, next))
  } catch (cause) {
    error.value = errorText(cause)
  } finally {
    busy.value = false
  }
}
</script>
