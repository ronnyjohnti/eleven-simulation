import { LocalizedError, localized } from '@eleven/simulation-engine'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const THEMES = ['light', 'soft', 'dark'] as const
export type Theme = (typeof THEMES)[number]
export type ThemePreference = Theme | 'system'

const isTheme = (value: unknown): value is Theme => THEMES.some((theme) => theme === value)

const STORAGE_THEME = 'eleven:theme'
const STORAGE_SKIN = 'eleven:custom-skin'
const DARK_SCHEME = '(prefers-color-scheme: dark)'
const THEME_VARIABLES = [
  '--color-bg',
  '--color-surface',
  '--color-surface-muted',
  '--color-text',
  '--color-text-secondary',
  '--color-border',
  '--color-primary',
  '--color-secondary',
  '--color-accent',
  '--color-accent-hover',
  '--color-on-primary',
  '--color-danger',
  '--color-warning',
  '--color-position-attack',
  '--color-position-midfield',
  '--color-position-defense',
  '--color-position-goalkeeper',
  // Panels, tables and texts of the game screens
  '--color-surface-dim',
  '--color-surface-bright',
  '--color-surface-container-lowest',
  '--color-surface-container-low',
  '--color-surface-container',
  '--color-surface-container-high',
  '--color-surface-container-highest',
  '--color-surface-variant',
  '--color-on-surface',
  '--color-on-surface-variant',
  '--color-outline',
  '--color-outline-variant',
  '--color-primary-container',
  '--color-on-primary-container',
  '--color-on-secondary',
  '--color-secondary-container',
  '--color-on-secondary-container',
  '--color-tertiary',
  '--color-on-tertiary',
  '--color-tertiary-container',
  '--color-on-tertiary-container',
  '--color-error',
  '--color-on-error',
  '--color-error-container',
  '--color-on-error-container',
  '--font-display',
  '--font-headline',
  '--font-body',
  '--font-mono',
  '--spacing-xs',
  '--spacing-sm',
  '--spacing-md',
  '--spacing-lg',
  '--spacing-xl',
  '--section-padding',
  '--gap',
  '--card-padding',
  '--radius-card',
  '--radius-control',
  '--radius-pill',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-xl',
  '--radius-2xl',
  '--shadow-card',
  '--shadow-lift',
] as const

/** A theme file of the player, on top of the theme of the game it was made from. */
interface CustomSkin {
  theme: Theme
  tokens: Record<string, string>
}

function systemTheme(): Theme {
  return window.matchMedia(DARK_SCHEME).matches ? 'dark' : 'light'
}

function readPreference(): ThemePreference {
  const saved = localStorage.getItem(STORAGE_THEME)
  return isTheme(saved) ? saved : 'system'
}

function readSkin(): CustomSkin | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_SKIN) ?? 'null')
    return saved && typeof saved === 'object' && 'tokens' in saved ? (saved as CustomSkin) : null
  } catch {
    return null
  }
}

/** The base theme a skin file asks for; without one, it goes on top of the theme in use. */
function readBaseTheme(skin: unknown): Theme | null {
  const base = skin && typeof skin === 'object' && 'theme' in skin ? skin.theme : null
  return isTheme(base) ? base : null
}

/** Only the known tokens, so that a file cannot set anything else on the page. */
function readTokens(skin: unknown): Record<string, string> {
  const known: readonly string[] = THEME_VARIABLES
  const entries = Object.entries(skin && typeof skin === 'object' ? skin : {}).flatMap(
    ([key, value]: [string, unknown]) => {
      const name = key.startsWith('--') ? key : `--${key}`
      return typeof value === 'string' && known.includes(name) ? [[name, value] as const] : []
    },
  )
  return Object.fromEntries(entries)
}

export const useThemeStore = defineStore('theme', () => {
  const preference = ref<ThemePreference>('system')
  const preferredBySystem = ref<Theme>('light')
  const skin = ref<CustomSkin | null>(null)
  const isCustom = computed(() => skin.value !== null)
  const activeTheme = computed<Theme>(
    () =>
      skin.value?.theme ??
      (preference.value === 'system' ? preferredBySystem.value : preference.value),
  )

  function apply(): void {
    const root = document.documentElement
    root.dataset.theme = activeTheme.value
    root.style.colorScheme = activeTheme.value === 'light' ? 'light' : 'dark'
    for (const name of THEME_VARIABLES) {
      const value = skin.value?.tokens[name]
      if (value) root.style.setProperty(name, value)
      else root.style.removeProperty(name)
    }
  }

  function init(): void {
    preference.value = readPreference()
    preferredBySystem.value = systemTheme()
    skin.value = readSkin()
    apply()
    window.matchMedia(DARK_SCHEME).addEventListener('change', () => {
      preferredBySystem.value = systemTheme()
      apply()
    })
  }

  /** Choosing a theme of the game puts the custom one aside. */
  function setPreference(chosen: ThemePreference): void {
    preference.value = chosen
    localStorage.setItem(STORAGE_THEME, chosen)
    removeSkin()
  }

  const nextTheme = computed<Theme>(
    () => THEMES[(THEMES.indexOf(activeTheme.value) + 1) % THEMES.length]!,
  )

  function toggleTheme(): void {
    setPreference(nextTheme.value)
  }

  /** Applies a skin file and keeps it for the next visits; throws when it holds no token. */
  function importSkin(content: unknown): void {
    const tokens = readTokens(content)
    if (Object.keys(tokens).length === 0) {
      throw new LocalizedError(localized('errors.skinWithoutColors'))
    }
    skin.value = { theme: readBaseTheme(content) ?? activeTheme.value, tokens }
    localStorage.setItem(STORAGE_SKIN, JSON.stringify(skin.value))
    apply()
  }

  function removeSkin(): void {
    skin.value = null
    localStorage.removeItem(STORAGE_SKIN)
    apply()
  }

  function getThemeConfig(): Record<string, string> {
    const styles = getComputedStyle(document.documentElement)
    const config: Record<string, string> = { theme: activeTheme.value }
    const missing: string[] = []

    for (const variable of THEME_VARIABLES) {
      const value = styles.getPropertyValue(variable).trim()
      if (!value) {
        missing.push(variable)
      } else {
        config[variable] = value
      }
    }

    if (missing.length > 0) {
      throw new LocalizedError(
        localized('errors.skinMissingColors', { names: missing.join(', ') }),
        `Theme variables are missing: ${missing.join(', ')}`,
      )
    }

    return config
  }

  return {
    preference,
    activeTheme,
    nextTheme,
    isCustom,
    init,
    setPreference,
    toggleTheme,
    importSkin,
    removeSkin,
    getThemeConfig,
  }
})
