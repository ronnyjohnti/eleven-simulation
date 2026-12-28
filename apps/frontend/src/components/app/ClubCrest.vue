<template>
  <img
    v-if="!imageFailed && logoSrc"
    :src="logoSrc"
    :alt="displayInitials"
    :width="size"
    :height="size * 1.1"
    class="crest-img"
    loading="lazy"
    @error="imageFailed = true"
  />

  <span
    v-else
    class="crest"
    :style="{ width: size + 'px', height: size + 'px' }"
    aria-hidden="true"
  >
    <svg viewBox="0 0 40 44" :width="size" :height="size * 1.1">
      <path
        d="M20 1 L37 6 V22 C37 33 29 40 20 43 C11 40 3 33 3 22 V6 Z"
        :fill="primaryColor"
        :stroke="outline"
        stroke-width="2"
      />
      <path d="M20 1 L37 6 V14 H3 V6 Z" :fill="secondaryColor" />
      <path
        d="M20 1 L37 6 V22 C37 33 29 40 20 43 C11 40 3 33 3 22 V6 Z"
        fill="#00000000"
        :stroke="outline"
        stroke-width="2"
      />
      <text
        x="20"
        y="30"
        text-anchor="middle"
        font-family="JetBrains Mono, monospace"
        font-size="10"
        font-weight="700"
        :fill="textColor"
      >
        {{ displayInitials }}
      </text>
    </svg>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import type { Club } from '@eleven/shared-types'
import { getCustomGraphicUrl } from '@/services/custom-graphics'

const props = withDefaults(
  defineProps<{
    clubId?: string | undefined
    club?: Club | null | undefined
    initials?: string
    primary?: string
    secondary?: string
    textColor?: string
    outline?: string
    size?: number
    crestUrl?: string
    /** Shown instead of any other image, such as the one of a patch that is not installed. */
    previewUrl?: string | undefined
  }>(),
  {
    clubId: '',
    club: null,
    initials: '',
    primary: '',
    secondary: '',
    textColor: '#FFFFFF',
    outline: '#FFFFFF',
    size: 28,
    crestUrl: '',
    previewUrl: '',
  },
)

const imageFailed = ref(false)
const customSrc = ref<string | null>(null)

const resolvedClubId = computed(() => props.club?.id || props.clubId || '')

async function checkCustomGraphic() {
  if (!resolvedClubId.value) {
    customSrc.value = null
    return
  }
  const url = await getCustomGraphicUrl('club', resolvedClubId.value)
  customSrc.value = url
}

onMounted(() => {
  checkCustomGraphic()
})

watch(resolvedClubId, () => {
  checkCustomGraphic()
})

const logoSrc = computed(() => {
  if (props.previewUrl) return props.previewUrl
  if (customSrc.value) return customSrc.value
  if (props.crestUrl) return props.crestUrl
  if (resolvedClubId.value) return `/clubs/${resolvedClubId.value}.png`
  return ''
})

watch(logoSrc, () => {
  imageFailed.value = false
})

const displayInitials = computed(() => {
  if (props.initials) return props.initials
  if (props.club?.shortName) return props.club.shortName.slice(0, 3).toUpperCase()
  if (props.club?.name) return props.club.name.slice(0, 3).toUpperCase()
  if (resolvedClubId.value) return resolvedClubId.value.slice(0, 3).toUpperCase()
  return 'ELE'
})

const primaryColor = computed(() => {
  if (props.primary) return props.primary
  if (props.club?.colors?.primary) return props.club.colors.primary
  return '#1A1B1E'
})

const secondaryColor = computed(() => {
  if (props.secondary) return props.secondary
  if (props.club?.colors?.secondary) return props.club.colors.secondary
  return '#38BDF8'
})
</script>

<style scoped>
.crest {
  display: inline-grid;
  place-items: center;
  line-height: 0;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
}
.crest-img {
  object-fit: contain;
  display: inline-block;
  vertical-align: middle;
}
</style>
