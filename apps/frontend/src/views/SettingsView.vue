<template>
  <div class="page-settings">
    <h1 class="title">{{ t('settings.title') }}</h1>

    <div class="grid gap-8">
      <!-- Temas -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="font-bold">Aparência</h2>
        </div>
        <div class="panel-body space-y-6">
          <div>
            <div class="label">Tema</div>
            <div class="flex items-center gap-3">
              <BaseButton
                :variant="themeStore.activeTheme === 'light' ? 'primary' : 'ghost'"
                radius="control"
                @click="themeStore.setTheme('light')"
                >Claro</BaseButton
              >
              <BaseButton
                :variant="themeStore.activeTheme === 'dark' ? 'primary' : 'ghost'"
                radius="control"
                @click="themeStore.setTheme('dark')"
                >Escuro</BaseButton
              >
              <BaseButton variant="ghost" radius="pill" @click="themeStore.toggleTheme()"
                >Alternar</BaseButton
              >
              <span class="text-sm" :style="{ color: 'var(--color-text-secondary)' }"
                >Atual: {{ themeStore.activeTheme }}</span
              >
            </div>
            <p class="hint">
              Respeita <code>prefers-color-scheme</code> e persiste em <code>localStorage</code>.
            </p>
          </div>

          <div class="flex items-center gap-4">
            <BaseButton
              :variant="themeStore.activeSkinId === 'default' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('default')"
              >Padrão</BaseButton
            >
            <BaseButton
              :variant="themeStore.activeSkinId === 'dark-fm' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('dark-fm')"
              >Dark FM</BaseButton
            >
            <BaseButton
              :variant="themeStore.activeSkinId === 'neuform-light' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('neuform-light')"
              >Neuform Light</BaseButton
            >
            <BaseButton
              :variant="themeStore.activeSkinId === 'neuform-dark' ? 'primary' : 'ghost'"
              radius="control"
              @click="themeStore.loadAndApplySkin('neuform-dark')"
              >Neuform Dark</BaseButton
            >
          </div>

          <div class="match-settings">
            <label for="match-duration" class="label">Duração da partida</label>
            <p class="hint">Define a velocidade da narração minuto a minuto durante as partidas.</p>
            <select id="match-duration" :value="matchSettings.duration" @change="setMatchDuration">
              <option value="very-fast">Muito rápida</option>
              <option value="fast">Rápida</option>
              <option value="normal">Normal</option>
              <option value="slow">Lenta</option>
            </select>
          </div>

          <hr :style="{ borderColor: 'var(--color-border)' }" />

          <div>
            <div class="mb-4">
              <div class="font-semibold">Importar Tema Customizado (skin.json)</div>
              <p class="text-sm" :style="{ color: 'var(--color-text-secondary)' }">
                Exporte os tokens do tema atual como JSON, edite os valores e importe o arquivo para
                aplicar suas alterações.
              </p>
            </div>
            <div class="mb-4">
              <BaseButton variant="accent" radius="control" @click="exportTheme"
                >Exportar tema JSON</BaseButton
              >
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
              <p :style="{ color: 'var(--color-text-secondary)' }">Solte o skin.json aqui</p>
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
                <a
                  href="/databases/eleven-real-world-2026.json"
                  download="eleven-real-world-2026.json"
                  class="text-xs underline"
                  :style="{ color: 'var(--color-accent)' }"
                >
                  Baixar base real 2026 (.json)
                </a>
                <BaseButton variant="ghost" radius="control" @click="loadBundledRealDb">
                  Carregar base real 2026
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
                accept=".json"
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
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { exportActiveSave } from '@/services/save-exporter'
import { importDatabase, type ImportProgress } from '@/services/database-importer'
import { useThemeStore } from '@/stores/useThemeStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import BaseButton from '@/components/base/BaseButton.vue'

const { t } = useI18n()
const themeStore = useThemeStore()
const matchSettings = useMatchSettingsStore()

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
  if (file) applyCustomSkin(file)
}

function handleSkinDrop(e: DragEvent) {
  const file = e.dataTransfer?.files[0]
  if (file) applyCustomSkin(file)
}

function exportTheme() {
  try {
    const json = JSON.stringify(themeStore.getThemeConfig(), null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'eleven-theme.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    skinMessage.value = { text: 'Arquivo eleven-theme.json exportado.', type: 'success' }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    skinMessage.value = { text: 'Erro ao exportar tema: ' + msg, type: 'error' }
  }
}

async function applyCustomSkin(file: File) {
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const config = JSON.parse(e.target?.result as string)
      themeStore.applyExternalSkin(config)
      skinMessage.value = { text: 'Tema customizado aplicado!', type: 'success' }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      skinMessage.value = { text: 'Erro ao processar skin.json: ' + msg, type: 'error' }
    }
  }
  reader.readAsText(file)
}

async function loadBundledRealDb() {
  message.value = null
  try {
    const resp = await fetch('/databases/eleven-real-world-2026.json')
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const content = await resp.text()
    await importDatabase(content, (p) => {
      importProgress.value = p
    })
    message.value = { text: t('settings.data.importSuccess'), type: 'success' }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    message.value = { text: t('settings.data.importError', { error: msg }), type: 'error' }
  } finally {
    importProgress.value = null
  }
}

async function startImport(file: File) {
  message.value = null
  const reader = new FileReader()
  reader.onload = async (e) => {
    const content = e.target?.result as string
    try {
      await importDatabase(content, (p) => {
        importProgress.value = p
      })
      message.value = { text: t('settings.data.importSuccess'), type: 'success' }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      message.value = { text: t('settings.data.importError', { error: msg }), type: 'error' }
    } finally {
      importProgress.value = null
    }
  }
  reader.readAsText(file)
}
</script>

<style scoped>
.page-settings {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--card-padding);
  background: var(--color-bg);
  color: var(--color-text);
}
.title {
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 500;
  margin-bottom: 24px;
  color: var(--color-text);
}
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}
.panel-header {
  padding: 16px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.panel-body {
  padding: 24px;
}
.label {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 8px;
}
.hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.match-settings select {
  min-width: 180px;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
}
</style>
