import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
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
    setState(prev => ({ ...prev, isLoading: true, error: null }))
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

  useEffect(() => { load() }, [load])

  function onSelectAssociation(associationId: string) {
    router.push(`/admin/${associationId}`)
  }

  function onAddAssociation() {
    router.push('/admin/new/edit')
  }

  return { ...state, refresh: load, onSelectAssociation, onAddAssociation }
}
