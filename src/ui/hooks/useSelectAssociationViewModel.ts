import { useCallback, useState } from 'react'
import { useFocusEffect, useRouter } from 'expo-router'
import { Association } from '../../model/association/Association'
import { UserPermissions } from '../../model/user/UserPermissions'
import { associationRepository, userRepository } from '../../model/db/repositoryFactory'

interface State {
  associations: Association[]
  canAddAssociation: boolean
  isLoading: boolean
  error: string | null
}

export function useSelectAssociationViewModel() {
  const router = useRouter()
  const [state, setState] = useState<State>({
    associations: [],
    canAddAssociation: false,
    isLoading: true,
    error: null,
  })

  const load = useCallback(async () => {
    // Only show the full-screen spinner on first load — refocus refetches stay silent,
    // so edits made in Edit Club show up here as soon as you navigate back.
    setState(prev => ({ ...prev, isLoading: prev.associations.length === 0, error: null }))
    try {
      const user = await userRepository.getCurrentUser()
      if (!user) {
        setState(prev => ({ ...prev, isLoading: false, error: 'Not signed in' }))
        return
      }
      const canAdd = UserPermissions.canAddAssociation(user.role)
      const associations =
        user.role === 'app_admin'
          ? await associationRepository.getAllAssociations()
          : await associationRepository.getManagedAssociations(user.id)
      setState({ associations, canAddAssociation: canAdd, isLoading: false, error: null })
    } catch (e) {
      setState(prev => ({ ...prev, isLoading: false, error: String(e) }))
    }
  }, [])

  useFocusEffect(useCallback(() => { load() }, [load]))

  function onSelectAssociation(associationId: string, name: string) {
    // Passing the name lets the next screen show it immediately instead of a
    // placeholder title while it fetches the full record.
    router.push({ pathname: '/admin/[associationId]', params: { associationId, name } })
  }

  function onAddAssociation() {
    router.push('/admin/new/edit')
  }

  return { ...state, refresh: load, onSelectAssociation, onAddAssociation }
}
