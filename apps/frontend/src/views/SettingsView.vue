<template>
  <div class="p-6 max-w-4xl mx-auto">
    <h1 class="text-2xl font-bold mb-6">{{ t('settings.title') }}</h1>

    <div class="grid gap-8">
      <!-- Temas -->
      <section class="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800">
        <div class="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <h2 class="font-bold">Aparência</h2>
        </div>
        <div class="p-6 space-y-6">
          <div class="flex items-center gap-4">
            <button 
              class="px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              :class="{ 'border-blue-600 ring-2 ring-blue-600/20': themeStore.activeSkinId === 'default' }"
              @click="themeStore.loadAndApplySkin('default')"
            >
              Padrão
            </button>
            <button 
              class="px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              :class="{ 'border-blue-600 ring-2 ring-blue-600/20': themeStore.activeSkinId === 'dark-fm' }"
              @click="themeStore.loadAndApplySkin('dark-fm')"
            >
              Dark FM
            </button>
          </div>

          <hr class="border-gray-100 dark:border-gray-700" />

          <div>
            <div class="mb-4">
              <div class="font-semibold">Importar Tema Customizado (skin.json)</div>
              <p class="text-sm text-gray-500">Arraste um arquivo JSON para aplicar um tema da comunidade.</p>
            </div>
            <div 
              class="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-8 text-center hover:border-blue-500 transition-colors cursor-pointer"
              @click="skinInput?.click()"
              @dragover.prevent
              @drop.prevent="handleSkinDrop"
            >
              <input 
                type="file" 
                ref="skinInput" 
                class="hidden" 
                accept=".json"
                @change="handleSkinFileChange"
              />
              <p class="text-gray-500">Solte o skin.json aqui</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Gestão de Dados -->
      <section class="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800">
        <div class="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <h2 class="font-bold">{{ t('settings.data.title') }}</h2>
        </div>
        
        <div class="p-6 space-y-8">
          <!-- Exportar Save -->
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="font-semibold">{{ t('settings.data.exportSave') }}</div>
              <p class="text-sm text-gray-500">{{ t('settings.data.exportSaveDesc') }}</p>
            </div>
            <button 
              class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              @click="handleExport"
            >
              {{ t('saves.export') }}
            </button>
          </div>

          <hr class="border-gray-100 dark:border-gray-700" />

          <!-- Importar Database -->
          <div>
            <div class="mb-4">
              <div class="font-semibold">{{ t('settings.data.importDatabase') }}</div>
              <p class="text-sm text-gray-500">{{ t('settings.data.importDatabaseDesc') }}</p>
            </div>

            <div 
              class="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-8 text-center hover:border-blue-500 transition-colors cursor-pointer"
              @click="fileInput?.click()"
              @dragover.prevent
              @drop.prevent="handleDrop"
            >
              <input 
                type="file" 
                ref="fileInput" 
                class="hidden" 
                accept=".json"
                @change="handleFileChange"
              />
              <div v-if="importProgress" class="space-y-2">
                <div class="text-sm font-medium">{{ t(`common.${importProgress.status}`) || importProgress.status }}</div>
                <div class="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                  <div 
                    class="bg-blue-600 h-full transition-all duration-300"
                    :style="{ width: `${(importProgress.processed / importProgress.total) * 100}%` }"
                  ></div>
                </div>
                <div class="text-xs text-gray-500">{{ importProgress.processed }} / {{ importProgress.total }}</div>
              </div>
              <div v-else>
                <p class="text-gray-500">{{ t('settings.data.dropFile') }}</p>
              </div>
            </div>

            <div v-if="message" :class="message.type === 'success' ? 'text-green-600' : 'text-red-600'" class="mt-2 text-sm">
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

const { t } = useI18n()
const themeStore = useThemeStore()

const fileInput = ref<HTMLInputElement | null>(null)
const skinInput = ref<HTMLInputElement | null>(null)
const importProgress = ref<ImportProgress | null>(null)
const message = ref<{ text: string, type: 'success' | 'error' } | null>(null)

async function handleExport() {
  try {
    await exportActiveSave()
  } catch (e: any) {
    alert(e.message)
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

async function applyCustomSkin(file: File) {
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const config = JSON.parse(e.target?.result as string)
      themeStore.applyExternalSkin(config)
      message.value = { text: 'Tema customizado aplicado!', type: 'success' }
    } catch (err: any) {
      message.value = { text: 'Erro ao processar skin.json: ' + err.message, type: 'error' }
    }
  }
  reader.readAsText(file)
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
    } catch (err: any) {
      message.value = { text: t('settings.data.importError', { error: err.message }), type: 'error' }
    } finally {
      importProgress.value = null
    }
  }
  reader.readAsText(file)
}
</script>
