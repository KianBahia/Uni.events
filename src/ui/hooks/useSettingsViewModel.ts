import { useState, useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import { User, UserRole } from '../../model/user/User'
import { userRepository } from '../../model/db/repositoryFactory'

interface SettingsState {
  user: User | null
  userRole: UserRole | null
  isLoading: boolean
}

export function useSettingsViewModel() {
  const [state, setState] = useState<SettingsState>({ user: null, userRole: null, isLoading: true })

  useFocusEffect(
    useCallback(() => {
      userRepository.getCurrentUser().then(user => {
        setState({ user: user ?? null, userRole: user?.role ?? null, isLoading: false })
      })
    }, [])
  )

  return {
    ...state,
    isAdmin: state.userRole === 'association_admin' || state.userRole === 'app_admin',
  }
}
