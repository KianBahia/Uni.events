import { useColorScheme } from 'react-native'
import { light, dark, brand } from './colors'
import { useThemeStore } from '../../model/store/themeStore'

// Dark equivalents of brand.pageBackground / brand.cardBackground
const DARK_PAGE_BG = '#111416'
const DARK_CARD_BG = '#1E2124'

export function useIsDark(): boolean {
  const system = useColorScheme()
  const preference = useThemeStore((s) => s.preference)
  if (preference === 'dark') return true
  if (preference === 'light') return false
  return system === 'dark'
}

export function useDynamicColors() {
  const isDark = useIsDark()
  const colors = isDark ? dark : light
  return {
    isDark,
    colors,
    pageBg: isDark ? DARK_PAGE_BG : brand.pageBackground,
    cardBg: isDark ? DARK_CARD_BG : brand.cardBackground,
  }
}
