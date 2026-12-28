<template>
  <button
    type="button"
    class="relative inline-flex shrink-0 rounded cursor-pointer group"
    :aria-label="t('patchEditor.graphics.change', { name })"
    :title="t('patchEditor.graphics.change', { name })"
    @click="input?.click()"
  >
    <ClubCrest
      v-if="type === 'club'"
      :club-id="imageId"
      :initials="name.slice(0, 3).toUpperCase()"
      :size="size"
      :preview-url="imageUrl(type, imageId)"
    />
    <PlayerPhoto
      v-else
      :player-id="imageId"
      :name="name"
      :size="size"
      :preview-url="imageUrl(type, imageId)"
    />
    <span
      class="material-symbols-outlined absolute -right-1.5 -bottom-1.5 text-[12px] p-0.5 rounded-full bg-primary text-on-primary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
      aria-hidden="true"
    >
      edit
    </span>
  </button>
  <input
    ref="input"
    type="file"
    class="hidden"
    accept="image/png,image/jpeg,image/webp"
    @change="choose"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import type { GraphicType } from '@/services/patch-graphics'

const props = withDefaults(
  defineProps<{ type: GraphicType; imageId: string; name: string; size?: number }>(),
  { size: 28 },
)

const { t } = useI18n()
const { imageUrl, setImage } = usePatchEditorContext()
const input = ref<HTMLInputElement>()

function choose() {
  const file = input.value?.files?.[0]
  if (file) setImage(props.type, props.imageId, file)
  if (input.value) input.value.value = ''
}
</script>
