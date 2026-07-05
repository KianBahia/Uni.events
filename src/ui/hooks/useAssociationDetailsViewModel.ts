import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { Association } from '../../model/association/Association'
import { Event } from '../../model/event/Event'
import { associationRepository, userRepository } from '../../model/db/repositoryFactory'

type State =
  | { status: 'loading' }
  | { status: 'success'; association: Association; events: Event[] }
  | { status: 'error'; message: string }

export function useAssociationDetailsViewModel(associationId: string) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [enrolledEventIds, setEnrolledEventIds] = useState<string[]>([])

  const load = useCallback(async () => {
    // Only show the full-screen spinner on first load — refocus refetches stay silent.
    setState((prev) => (prev.status === 'success' ? prev : { status: 'loading' }))
    try {
      const [association, eventsResult, currentUser] = await Promise.all([
        associationRepository.getAssociation(associationId),
        associationRepository.getEventsForAssociation(associationId),
        userRepository.getCurrentUser(),
      ])
      if (!association) {
        setState({ status: 'error', message: 'Association not found' })
        return
      }
      if (currentUser) {
        const [subscribedIds, enrolled] = await Promise.all([
          userRepository.getSubscribedAssociationIds(currentUser.id),
          userRepository.getEnrolledEventIds(currentUser.id),
        ])
        setIsSubscribed(subscribedIds.includes(associationId))
        setEnrolledEventIds(enrolled)
      }
      setState({
        status: 'success',
        association,
        events: eventsResult.success ? eventsResult.data : [],
      })
    } catch {
      setState({ status: 'error', message: 'Failed to load association' })
    }
  }, [associationId])

  useFocusEffect(useCallback(() => { load() }, [load]))

  const handleSubscribe = useCallback(async () => {
    setIsSubscribed(true)
    const result = await userRepository.subscribeToAssociation(associationId)
    if (!result.success) setIsSubscribed(false)
  }, [associationId])

  const handleUnsubscribe = useCallback(async () => {
    setIsSubscribed(false)
    const result = await userRepository.unsubscribeFromAssociation(associationId)
    if (!result.success) setIsSubscribed(true)
  }, [associationId])

  return { state, isSubscribed, enrolledEventIds, handleSubscribe, handleUnsubscribe }
}
