<template>
  <div class="page-settings">
    <h1 class="title">{{ t('settings.title') }}</h1>

    <div class="grid gap-8">
      <!-- Idioma / Language Selection -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="font-bold">{{ t('settings.language') }}</h2>
        </div>
        <div class="panel-body space-y-4">
          <p class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
            {{ t('settings.selectLanguage') }}
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <BaseButton
              v-for="lang in availableLanguages"
              :key="lang.code"
              :variant="currentLocale === lang.code ? 'primary' : 'ghost'"
              radius="control"
              @click="changeLocale(lang.code)"
            >
              {{ lang.label }}
            </BaseButton>
          </div>
        </div>
      </section>

      <!-- Temas -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="font-bold">{{ t('settings.appearance') }}</h2>
        </div>
        <div class="panel-body space-y-6">
          <div>
            <div class="label">{{ t('settings.theme') }}</div>
            <div class="flex items-center gap-3">
              <BaseButton
                :variant="themeStore.activeTheme === 'light' ? 'primary' : 'ghost'"
                radius="control"
                @click="themeStore.setTheme('light')"
              >
                {{ t('settings.themes.light') }}
              </BaseButton>
              <BaseButton
                :variant="themeStore.activeTheme === 'dark' ? 'primary' : 'ghost'"
                radius="control"
                @click="themeStore.setTheme('dark')"
              >
                {{ t('settings.themes.dark') }}
              </BaseButton>
              <BaseButton variant="ghost" radius="pill" @click="themeStore.toggleTheme()">
                {{ t('settings.themes.toggle') }}
              </BaseButton>
              <span class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
                {{ t('settings.themes.current', { theme: themeStore.activeTheme }) }}
              </span>
            </div>
            <p class="hint">
              {{ t('settings.themes.hint') }}
            </p>
          </div>

          <div class="flex items-center gap-4 flex-wrap">
            <BaseButton
              :variant="themeStore.activeSkinId === 'default' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('default')"
            >
              {{ t('settings.skins.default') }}
            </BaseButton>
            <BaseButton
              :variant="themeStore.activeSkinId === 'dark-fm' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('dark-fm')"
            >
              {{ t('settings.skins.darkFm') }}
            </BaseButton>
            <BaseButton
              :variant="themeStore.activeSkinId === 'neuform-light' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('neuform-light')"
            >
              {{ t('settings.skins.neuformLight') }}
            </BaseButton>
            <BaseButton
              :variant="themeStore.activeSkinId === 'neuform-dark' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('neuform-dark')"
            >
              {{ t('settings.skins.neuformDark') }}
            </BaseButton>
          </div>

          <div class="match-settings">
            <label for="match-duration" class="label">{{ t('settings.matchDuration.label') }}</label>
            <p class="hint">{{ t('settings.matchDuration.hint') }}</p>
            <select id="match-duration" :value="matchSettings.duration" @change="setMatchDuration">
              <option value="very-fast">{{ t('settings.matchDuration.veryFast') }}</option>
              <option value="fast">{{ t('settings.matchDuration.fast') }}</option>
              <option value="normal">{{ t('settings.matchDuration.normal') }}</option>
              <option value="slow">{{ t('settings.matchDuration.slow') }}</option>
            </select>
          </div>

          <hr :style="{ borderColor: 'var(--color-border)' }" />

          <div>
            <div class="mb-4">
              <div class="font-semibold">{{ t('settings.customSkin.title') }}</div>
              <p class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
                {{ t('settings.customSkin.desc') }}
              </p>
            </div>
            <div class="mb-4">
              <BaseButton variant="accent" radius="control" @click="exportTheme">
                {{ t('settings.customSkin.exportBtn') }}
              </BaseButton>
            </div>
            <div
              class="border-2 border-dashed rounded-xl p-8 text-center hover:border-[var(--color-accent)] transition-colors cursor-pointer"
              :style="{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }"
              @click="skinInput?.click()"
              @dragover.prevent
              @drop.prevent="handleSkinDrop"
            >
              <input
                ref="skinInput"
                type="file"
                class="hidden"
                accept=".json"
                @change="handleSkinFileChange"
              />
              <p :style="{ color: 'var(--color-text-secondary)' }">
                {{ t('settings.customSkin.dropHere') }}
              </p>
            </div>
            <div
              v-if="skinMessage"
              :style="{
                color: skinMessage.type === 'success' ? 'var(--color-primary)' : '#ef4444',
              }"
              class="mt-2 text-sm"
            >
              {{ skinMessage.text }}
            </div>
          </div>
        </div>
      </section>

      <!-- Gestão de Dados -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="font-bold">{{ t('settings.data.title') }}</h2>
        </div>
        <div class="panel-body space-y-8">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="font-semibold">{{ t('settings.data.exportSave') }}</div>
              <p class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
                {{ t('settings.data.exportSaveDesc') }}
              </p>
            </div>
            <BaseButton variant="accent" radius="control" @click="handleExport">{{
              t('saves.export')
            }}</BaseButton>
          </div>

          <hr :style="{ borderColor: 'var(--color-border)' }" />

          <div>
            <div class="mb-4 flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div class="font-semibold">{{ t('settings.data.importDatabase') }}</div>
                <p class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
                  {{ t('settings.data.importDatabaseDesc') }}
                </p>
              </div>
              <div class="flex items-center gap-2">
                <RouterLink to="/patch-editor">
                  <BaseButton variant="secondary" radius="control">
                    🛠️ {{ t('patchEditor.title') }}
                  </BaseButton>
                </RouterLink>
                <BaseButton variant="ghost" radius="control" @click="loadBundledRealDb">
                  {{ t('settings.data.importDatabase') }}
                </BaseButton>
              </div>
            </div>

            <div
              class="border-2 border-dashed rounded-xl p-8 text-center hover:border-[var(--color-accent)] transition-colors cursor-pointer"
              :style="{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }"
              @click="fileInput?.click()"
              @dragover.prevent
              @drop.prevent="handleDrop"
            >
              <input
                ref="fileInput"
                type="file"
                class="hidden"
                accept=".json,.elevenpatch,.zip"
                @change="handleFileChange"
              />
              <div v-if="importProgress" class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t(`common.${importProgress.status}`) || importProgress.status }}
                </div>
                <div
                  class="w-full h-2 rounded-full overflow-hidden"
                  :style="{ background: 'var(--color-border)' }"
                >
                  <div
                    class="bg-[var(--color-accent)] h-full transition-all duration-300"
                    :style="{
                      width: `${(importProgress.processed / importProgress.total) * 100}%`,
                    }"
                  />
                </div>
                <div class="text-xs" :style="{ color: 'var(--color-text-secondary)' }">
                  {{ importProgress.processed }} / {{ importProgress.total }}
                </div>
              </div>
              <div v-else>
                <p :style="{ color: 'var(--color-text-secondary)' }">
                  {{ t('settings.data.dropFile') }}
                </p>
              </div>
            </div>

            <div
              v-if="message"
              :style="{ color: message.type === 'success' ? 'var(--color-primary)' : '#ef4444' }"
              class="mt-2 text-sm"
            >
              {{ message.text }}
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { exportActiveSave } from '@/services/save-exporter'
import { importDatabase, type ImportProgress } from '@/services/database-importer'
import { readElevenPatch, installElevenPatch } from '@/services/eleven-patch'
import { useThemeStore } from '@/stores/useThemeStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import { setAppLocale } from '@/i18n'
import type { SupportedLocale } from '@eleven/localization'
import BaseButton from '@/components/base/BaseButton.vue'

const { t, locale } = useI18n()
const themeStore = useThemeStore()
const matchSettings = useMatchSettingsStore()

const currentLocale = computed(() => locale.value)
const availableLanguages: Array<{ code: SupportedLocale; label: string }> = [
  { code: 'pt-BR', label: t('settings.languages.ptBR') },
  { code: 'en-US', label: t('settings.languages.enUS') },
  { code: 'es-ES', label: t('settings.languages.esES') },
]

function changeLocale(newLocale: SupportedLocale) {
  setAppLocale(newLocale)
}

const fileInput = ref<HTMLInputElement | null>(null)
const skinInput = ref<HTMLInputElement | null>(null)
const importProgress = ref<ImportProgress | null>(null)
const message = ref<{ text: string; type: 'success' | 'error' } | null>(null)
const skinMessage = ref<{ text: string; type: 'success' | 'error' } | null>(null)

function setMatchDuration(event: Event): void {
  matchSettings.setDuration((event.target as HTMLSelectElement).value as MatchDuration)
}

async function handleExport() {
  try {
    await exportActiveSave()
  } catch (e: unknown) {
    alert(e instanceof Error ? e.message : String(e))
  }
}

function handleFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) startImport(file)
}

function handleDrop(e: DragEvent) {
  const file = e.dataTransfer?.files[0]
  if (file) startImport(file)
}

function handleSkinFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) startSkinImport(file)
}

function handleSkinDrop(e: DragEvent) {
  const file = e.dataTransfer?.files[0]
  if (file) startSkinImport(file)
}

async function startImport(file: File) {
  message.value = null
  importProgress.value = { processed: 0, total: 1, status: 'loading' }

  try {
    if (file.name.endsWith('.elevenpatch') || file.name.endsWith('.zip')) {
      const patchPkg = await readElevenPatch(file, (_status, percent) => {
        importProgress.value = { processed: percent, total: 100, status: 'loading' }
      })

      const res = await installElevenPatch(patchPkg, (_status, current, total) => {
        importProgress.value = { processed: current, total, status: 'importing' }
      })

      message.value = {
        type: 'success',
        text: `${t('settings.data.importSuccess')} (${res.clubsImported} escudos, ${res.facesImported} faces instaladas)`,
      }
    } else {
      const text = await file.text()
      const data = JSON.parse(text)
      const result = await importDatabase(data, (p) => {
        importProgress.value = p
      })

      if (result.success) {
        message.value = {
          type: 'success',
          text: t('settings.data.importSuccess'),
        }
      } else {
        message.value = {
          type: 'error',
          text: t('settings.data.importError', { error: result.errors.join(', ') }),
        }
      }
    }
  } catch (err: unknown) {
    message.value = {
      type: 'error',
      text: t('settings.data.importError', {
        error: err instanceof Error ? err.message : String(err),
      }),
    }
  } finally {
    importProgress.value = null
    if (fileInput.value) fileInput.value.value = ''
  }
}

async function loadBundledRealDb() {
  try {
    const res = await fetch('/databases/eleven-real-world-2026.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const result = await importDatabase(data, (p) => {
      importProgress.value = p
    })
    if (result.success) {
      message.value = {
        type: 'success',
        text: t('settings.data.importSuccess'),
      }
    } else {
      message.value = {
        type: 'error',
        text: t('settings.data.importError', { error: result.errors.join(', ') }),
      }
    }
  } catch (err: unknown) {
    message.value = {
      type: 'error',
      text: t('settings.data.importError', {
        error: err instanceof Error ? err.message : String(err),
      }),
    }
  }
}

async function startSkinImport(file: File) {
  skinMessage.value = null
  try {
    const text = await file.text()
    const skinJson = JSON.parse(text)
    const res = themeStore.importSkin(skinJson)
    if (res.success) {
      skinMessage.value = {
        type: 'success',
        text: t('settings.customSkin.success'),
      }
    } else {
      skinMessage.value = {
        type: 'error',
        text: res.error || t('settings.customSkin.error', { error: 'Unknown' }),
      }
    }
  } catch (err: unknown) {
    skinMessage.value = {
      type: 'error',
      text: t('settings.customSkin.error', {
        error: err instanceof Error ? err.message : String(err),
      }),
    }
  } finally {
    if (skinInput.value) skinInput.value.value = ''
  }
}

function exportTheme() {
  const currentTokens = themeStore.exportCurrentTheme()
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(currentTokens, null, 2))
  const downloadAnchor = document.createElement('a')
  downloadAnchor.setAttribute('href', dataStr)
  downloadAnchor.setAttribute('download', `skin-${themeStore.activeSkinId}-${themeStore.activeTheme}.json`)
  document.body.appendChild(downloadAnchor)
  downloadAnchor.click()
  downloadAnchor.remove()
}
</script>

<style scoped>
.page-settings {
  max-width: 900px;
  margin: 0 auto;
}
.title {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 24px;
  color: var(--color-text);
}
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.panel-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
.panel-body {
  padding: 20px;
}
.label {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--color-text);
}
.hint {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-top: 6px;
}
.match-settings {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.match-settings select {
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  max-width: 200px;
  margin-top: 4px;
}
</style>
