<template>
  <span class="photo" :style="{ width: size + 'px', height: size + 'px' }" aria-hidden="true">
    <img v-if="!broken && src" :src="src" :alt="alt" loading="lazy" @error="broken = true" />
    <span v-else class="fallback">{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { getCustomGraphicUrl } from '@/services/custom-graphics'

const props = withDefaults(
  defineProps<{
    playerId?: string
    name?: string
    size?: number
    /** Shown instead of any other image, such as the one of a patch that is not installed. */
    previewUrl?: string | undefined
  }>(),
  { playerId: '', name: '?', size: 64, previewUrl: '' },
)

const broken = ref(false)
const customSrc = ref<string | null>(null)

async function checkCustomGraphic() {
  if (!props.playerId) {
    customSrc.value = null
    return
  }
  const cleanKey = props.playerId.startsWith('fm_') ? props.playerId.slice(3) : props.playerId
  const url = await getCustomGraphicUrl('face', cleanKey)
  customSrc.value = url
}

onMounted(() => {
  checkCustomGraphic()
})

const src = computed(() => {
  if (props.previewUrl) return props.previewUrl
  if (customSrc.value) return customSrc.value
  if (!props.playerId) return ''
  // Jogadores do patch Mundo Real têm id "fm_<uid>" e rosto em /faces/face_<uid>.png
  if (props.playerId.startsWith('fm_')) return `/faces/face_${props.playerId.slice(3)}.png`
  // As fotos do Wikimedia Commons usam o id do jogador, "tm_<id>" ou "wp_<clube>_<código>"
  if (/^(tm|wp)_/.test(props.playerId)) return `/faces/${props.playerId}.jpg`
  return `/players/${props.playerId}.jpg`
})

watch(
  () => props.playerId,
  () => {
    broken.value = false
    checkCustomGraphic()
  },
)
watch(src, () => (broken.value = false))
const initials = computed(() =>
  props.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join(''),
)
const alt = computed(() => props.name)
</script>

<style scoped>
.photo {
  display: inline-grid;
  place-items: center;
  border-radius: 9999px;
  overflow: hidden;
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  flex-shrink: 0;
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.fallback {
  font-family: var(--font-display);
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 0.9em;
}
</style>
