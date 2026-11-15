import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { SupportedLocale } from '@eleven/localization'
import { i18n } from '@/i18n'

/**
 * Global app state — locale, theme, online status.
 */
export const useAppStore = defineStore('app', () => {
  const locale = ref<SupportedLocale>('pt-BR')
  const isOnline = ref(navigator.onLine)

  function setLocale(newLocale: SupportedLocale) {
    locale.value = newLocale
    // vue-i18n legacy:false exposes locale as WritableComputedRef; cast for strict typecheck
    ;(i18n.global.locale as unknown as { value: SupportedLocale }).value = newLocale
    document.documentElement.setAttribute('lang', newLocale)
  }

  // Track online/offline status
  window.addEventListener('online', () => { isOnline.value = true })
  window.addEventListener('offline', () => { isOnline.value = false })

  return { locale, isOnline, setLocale }
})
