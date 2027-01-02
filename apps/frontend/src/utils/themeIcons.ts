import type { ThemePreference } from '@/stores/useThemeStore'

export const THEME_ICONS: Record<ThemePreference, string> = {
  light: 'light_mode',
  soft: 'wb_twilight',
  dark: 'dark_mode',
  system: 'devices',
}
