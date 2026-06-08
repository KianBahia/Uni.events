import { useEffect, useState } from 'react'
import { UserRole } from '../../model/user/User'
import { userRepository } from '../../model/db/repositoryFactory'

interface SettingsState {
  userRole: UserRole | null
  isLoading: boolean
}

export function useSettingsViewModel() {
  const [state, setState] = useState<SettingsState>({ userRole: null, isLoading: true })

  useEffect(() => {
    userRepository.getCurrentUser().then(user => {
      setState({ userRole: user?.role ?? null, isLoading: false })
    })
  }, [])

  return {
    ...state,
    isAdmin: state.userRole === 'association_admin' || state.userRole === 'app_admin',
  }
}
