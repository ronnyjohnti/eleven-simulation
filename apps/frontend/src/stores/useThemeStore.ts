import { LocalizedError, localized } from '@eleven/simulation-engine'
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export type Theme = 'light' | 'dark'
type SkinId = 'default' | 'dark-fm' | 'neuform-light' | 'neuform-dark' | string

const STORAGE_THEME = 'eleven:theme'
const STORAGE_SKIN = 'eleven:skinId'
const VALID_THEMES: Theme[] = ['light', 'dark']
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
  '--font-display',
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
  '--shadow-card',
  '--shadow-lift',
] as const

function getPreferredTheme(): Theme {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

function applyThemeToDom(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

function applyVariables(vars: Record<string, string>): void {
  const root = document.documentElement
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value)
  }
}

export const useThemeStore = defineStore('theme', () => {
  const activeTheme = ref<Theme>('light')
  const activeSkinId = ref<SkinId>((localStorage.getItem(STORAGE_SKIN) as SkinId) ?? 'default')
  const isDark = computed(() => activeTheme.value === 'dark')

  function init(): void {
    const savedTheme = localStorage.getItem(STORAGE_THEME) as Theme | null
    const savedSkin = localStorage.getItem(STORAGE_SKIN) as SkinId | null

    if (savedTheme && VALID_THEMES.includes(savedTheme)) {
      activeTheme.value = savedTheme
    } else if (savedSkin) {
      // compat: dark-fm → dark, default → light
      activeTheme.value = savedSkin === 'dark-fm' || savedSkin === 'neuform-dark' ? 'dark' : 'light'
      if (!savedTheme) {
        activeTheme.value = getPreferredTheme()
        // if no theme saved but skin exists, prefer skin's theme
        if (savedSkin === 'dark-fm' || savedSkin === 'neuform-dark') activeTheme.value = 'dark'
        if (savedSkin === 'default' || savedSkin === 'neuform-light') activeTheme.value = 'light'
      }
    } else {
      activeTheme.value = getPreferredTheme()
    }

    if (savedSkin) activeSkinId.value = savedSkin
    applyThemeToDom(activeTheme.value)
  }

  function setTheme(theme: Theme): void {
    if (!VALID_THEMES.includes(theme)) return
    activeTheme.value = theme
    localStorage.setItem(STORAGE_THEME, theme)
    // keep skin in sync for compat
    const skinForTheme: SkinId = theme === 'dark' ? 'neuform-dark' : 'neuform-light'
    activeSkinId.value = skinForTheme
    localStorage.setItem(STORAGE_SKIN, skinForTheme)
    applyThemeToDom(theme)
  }

  function toggleTheme(): void {
    setTheme(activeTheme.value === 'dark' ? 'light' : 'dark')
  }

  function updateThemeVariables(): void {
    applyThemeToDom(activeTheme.value)
  }

  async function loadAndApplySkin(skinId: SkinId): Promise<void> {
    activeSkinId.value = skinId
    localStorage.setItem(STORAGE_SKIN, skinId)
    // aliases: default/neuform-light → light, dark-fm/neuform-dark → dark
    if (skinId === 'dark-fm' || skinId === 'neuform-dark') {
      setTheme('dark')
      return
    }
    if (skinId === 'default' || skinId === 'neuform-light') {
      setTheme('light')
      return
    }
    // unknown skin id — try to infer from id string
    if (skinId.toLowerCase().includes('dark')) {
      setTheme('dark')
    } else {
      setTheme('light')
    }
  }

  function applyExternalSkin(config: Record<string, string>): void {
    // only known token keys are applied, fallback to direct apply
    const allowed = new Set<string>(THEME_VARIABLES)
    const filtered: Record<string, string> = {}
    for (const [k, v] of Object.entries(config)) {
      const key = k.startsWith('--') ? k : `--${k}`
      if (allowed.has(key) || k.startsWith('--color-') || k.startsWith('--radius-')) {
        filtered[key] = v
      }
    }
    if (Object.keys(filtered).length > 0) {
      applyVariables(filtered)
    } else {
      applyVariables(config)
    }
  }

  /** Applies a skin file; throws when it holds no theme token. */
  function importSkin(skin: unknown): void {
    const tokens = Object.entries(skin && typeof skin === 'object' ? skin : {}).filter(
      (entry): entry is [string, string] => {
        const [key, value] = entry as [string, unknown]
        const name = key.startsWith('--') ? key : `--${key}`
        return typeof value === 'string' && (THEME_VARIABLES as readonly string[]).includes(name)
      },
    )
    if (tokens.length === 0) throw new LocalizedError(localized('errors.skinWithoutColors'))
    applyExternalSkin(Object.fromEntries(tokens))
  }

  function getThemeConfig(): Record<string, string> {
    const styles = getComputedStyle(document.documentElement)
    const config: Record<string, string> = {}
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
    activeTheme,
    activeSkinId,
    isDark,
    init,
    setTheme,
    toggleTheme,
    updateThemeVariables,
    loadAndApplySkin,
    applyExternalSkin,
    importSkin,
    getThemeConfig,
  }
})
