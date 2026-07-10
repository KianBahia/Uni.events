import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type ThemePreference = 'system' | 'light' | 'dark'

interface ThemeState {
  preference: ThemePreference
  setPreference: (p: ThemePreference) => void
  loadPreference: () => Promise<void>
}

const KEY = '@uni-events_theme'

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  setPreference: (preference) => {
    set({ preference })
    AsyncStorage.setItem(KEY, preference).catch(() => {})
  },
  loadPreference: async () => {
    try {
      const stored = await AsyncStorage.getItem(KEY)
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        set({ preference: stored })
      }
    } catch {}
  },
}))
