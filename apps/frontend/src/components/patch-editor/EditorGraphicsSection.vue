<template>
  <div class="flex flex-col gap-6">
    <p class="text-sm text-on-surface-variant">{{ t('patchEditor.graphics.desc') }}</p>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <KpiTile
        :label="t('patchEditor.graphics.clubsWithCrest')"
        :value="`${clubs.length - clubsWithout.length} / ${clubs.length}`"
        :hint="t('patchEditor.graphics.inPatch', { count: clubLogos.size })"
        icon="shield"
      />
      <KpiTile
        :label="t('patchEditor.graphics.playersWithPhoto')"
        :value="`${playersWithPhoto} / ${players.length}`"
        :hint="t('patchEditor.graphics.inPatch', { count: playerFaces.size })"
        icon="account_circle"
      />
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <EditorBlock
        v-for="zone in ZONES"
        :key="zone.type"
        :title="t(`patchEditor.graphics.${zone.title}`)"
        :hint="t(`patchEditor.graphics.${zone.hint}`)"
      >
        <button
          type="button"
          class="border-2 border-dashed border-outline-variant/40 rounded-xl p-6 text-sm text-on-surface-variant hover:border-primary hover:text-on-surface cursor-pointer"
          @click="pick(zone.type)"
          @dragover.prevent
          @drop.prevent="addFiles(zone.type, $event.dataTransfer?.files)"
        >
          {{ t('patchEditor.graphics.dropHere') }}
        </button>
      </EditorBlock>
    </div>
    <input
      ref="input"
      type="file"
      multiple
      accept="image/png,image/jpeg,image/webp"
      class="hidden"
      @change="addFiles(picking, input?.files)"
    />

    <p v-if="strangers.length" class="px-3 py-2 rounded-lg text-sm bg-error/10 text-error" role="status">
      {{
        t('patchEditor.graphics.strangers', {
          count: strangers.length,
          files: strangers.slice(0, 8).join(', '),
        })
      }}
    </p>

    <EditorBlock
      v-if="clubsWithout.length"
      :title="t('patchEditor.graphics.clubsWithout', { count: clubsWithout.length })"
      :hint="t('patchEditor.graphics.clubsWithoutHint')"
    >
      <ul class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        <li
          v-for="club in clubsWithout.slice(0, LISTED_CLUBS)"
          :key="club.id"
          class="flex items-center gap-2.5 p-2 rounded-lg bg-surface-container-low text-sm text-on-surface min-w-0"
        >
          <EditorImage type="club" :image-id="club.id" :name="club.name" />
          <span class="truncate">{{ club.name }}</span>
        </li>
      </ul>
    </EditorBlock>

    <div v-if="clubLogos.size + playerFaces.size > 0">
      <RowButton icon="delete" tone="danger" @click="clearAll">
        {{ t('patchEditor.graphics.clearGraphics') }}
      </RowButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import KpiTile from '@/components/app/KpiTile.vue'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { graphicKey, graphicKeyOfFile, type GraphicType } from '@/services/patch-graphics'
import EditorBlock from './EditorBlock.vue'
import EditorImage from './EditorImage.vue'

const ZONES = [
  { type: 'club', title: 'uploadClubLogo', hint: 'crestFiles' },
  { type: 'face', title: 'uploadFaces', hint: 'faceFiles' },
] as const
const LISTED_CLUBS = 40

const props = defineProps<{
  clubLogos: Map<string, Blob>
  playerFaces: Map<string, Blob>
  players: Player[]
}>()

const { t } = useI18n()
const { clubOptions: clubs, hasImage, setImage } = usePatchEditorContext()

const input = ref<HTMLInputElement>()
const picking = ref<GraphicType>('club')

const clubsWithout = computed(() => clubs.value.filter(({ id }) => !hasImage('club', id)))
const playersWithPhoto = computed(
  () => props.players.filter(({ id }) => hasImage('face', id)).length,
)
/** Images whose name is not the id of anyone, which would never be shown. */
const strangers = computed(() => {
  const without = (type: GraphicType, images: Map<string, Blob>, ids: string[]) => {
    const known = new Set(ids.map((id) => graphicKey(type, id)))
    return [...images.keys()].filter((key) => !known.has(key))
  }
  return [
    ...without('club', props.clubLogos, clubs.value.map(({ id }) => id)),
    ...without('face', props.playerFaces, props.players.map(({ id }) => id)),
  ]
})

function pick(type: GraphicType) {
  picking.value = type
  input.value?.click()
}

function addFiles(type: GraphicType, files: FileList | null | undefined) {
  for (const file of files ?? []) {
    if (file.type.startsWith('image/')) setImage(type, graphicKeyOfFile(type, file.name), file)
  }
  if (input.value) input.value.value = ''
}

function clearAll() {
  props.clubLogos.clear()
  props.playerFaces.clear()
}
</script>
