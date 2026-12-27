<template>
  <div class="space-y-6">
    <div class="panel">
      <div class="panel-header">
        <h2 class="font-bold">{{ t('patchEditor.graphics.title') }}</h2>
        <p class="text-xs text-[var(--color-text-secondary)] mt-1">
          {{ t('patchEditor.graphics.desc') }}
        </p>
      </div>

      <div class="panel-body space-y-6">
        <!-- Status de imagens na memória -->
        <div class="flex items-center gap-4 flex-wrap bg-[var(--color-surface-muted)] p-4 rounded-lg">
          <div>
            <span class="text-xs text-[var(--color-text-secondary)] block">{{ t('patchEditor.fields.crestsLoaded') }}</span>
            <strong class="text-lg text-[var(--color-primary)]">{{ clubLogos.size }}</strong>
          </div>
          <div class="border-l border-[var(--color-border)] pl-4">
            <span class="text-xs text-[var(--color-text-secondary)] block">{{ t('patchEditor.fields.facesLoaded') }}</span>
            <strong class="text-lg text-[var(--color-primary)]">{{ playerFaces.size }}</strong>
          </div>
          <div class="ml-auto">
            <BaseButton
              v-if="clubLogos.size > 0 || playerFaces.size > 0"
              variant="ghost"
              radius="control"
              @click="clearAll"
            >
              {{ t('patchEditor.graphics.clearGraphics') }}
            </BaseButton>
          </div>
        </div>

        <!-- Upload de Escudos -->
        <div>
          <label class="label">{{ t('patchEditor.graphics.uploadClubLogo') }}</label>
          <div
            class="drop-zone"
            @dragover.prevent
            @drop.prevent="handleClubsDrop"
            @click="triggerClubsInput"
          >
            <input
              ref="clubsInput"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              class="hidden"
              @change="handleClubsFileChange"
            />
            <p class="text-sm font-medium">{{ t('patchEditor.graphics.dropHere') }}</p>
            <p class="text-xs text-[var(--color-text-secondary)]">{{ t('patchEditor.fields.crestFiles', { files: 'flamengo.png, palmeiras.png, milan.png' }) }}</p>
          </div>
        </div>

        <!-- Upload de Faces -->
        <div>
          <label class="label">{{ t('patchEditor.graphics.uploadFaces') }}</label>
          <div
            class="drop-zone"
            @dragover.prevent
            @drop.prevent="handleFacesDrop"
            @click="triggerFacesInput"
          >
            <input
              ref="facesInput"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              class="hidden"
              @change="handleFacesFileChange"
            />
            <p class="text-sm font-medium">{{ t('patchEditor.graphics.dropHere') }}</p>
            <p class="text-xs text-[var(--color-text-secondary)]">{{ t('patchEditor.fields.faceFiles', { first: 'face_319221.png', second: '319221.png' }) }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'

const props = defineProps<{
  clubLogos: Map<string, Blob>
  playerFaces: Map<string, Blob>
}>()

const { t } = useI18n()
const clubsInput = ref<HTMLInputElement | null>(null)
const facesInput = ref<HTMLInputElement | null>(null)

function triggerClubsInput() {
  clubsInput.value?.click()
}

function triggerFacesInput() {
  facesInput.value?.click()
}

function processClubFiles(files: FileList | File[]) {
  for (const f of Array.from(files)) {
    const key = f.name.replace(/\.[^/.]+$/, '').toLowerCase()
    props.clubLogos.set(key, f)
  }
}

function processFaceFiles(files: FileList | File[]) {
  for (const f of Array.from(files)) {
    let key = f.name.replace(/\.[^/.]+$/, '').toLowerCase()
    if (key.startsWith('face_')) {
      key = key.replace(/^face_/, '')
    }
    props.playerFaces.set(key, f)
  }
}

function handleClubsFileChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (files) processClubFiles(files)
}

function handleClubsDrop(e: DragEvent) {
  const files = e.dataTransfer?.files
  if (files) processClubFiles(files)
}

function handleFacesFileChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (files) processFaceFiles(files)
}

function handleFacesDrop(e: DragEvent) {
  const files = e.dataTransfer?.files
  if (files) processFaceFiles(files)
}

function clearAll() {
  props.clubLogos.clear()
  props.playerFaces.clear()
}
</script>

<style scoped>
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.panel-header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
.panel-body {
  padding: 18px;
}
.label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--color-text);
}
.drop-zone {
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-card);
  padding: 24px;
  text-align: center;
  cursor: pointer;
  background: var(--color-surface);
  transition: border-color 0.2s, background-color 0.2s;
}
.drop-zone:hover {
  border-color: var(--color-primary);
  background-color: var(--color-surface-hover);
}
</style>
