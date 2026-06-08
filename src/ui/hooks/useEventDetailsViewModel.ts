import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { Association } from '../../model/association/Association'
import { Event } from '../../model/event/Event'
import { User } from '../../model/user/User'
import { associationRepository, eventRepository, userRepository } from '../../model/db/repositoryFactory'

type State =
  | { status: 'loading' }
  | { status: 'success'; event: Event; association: Association | null; attendees: User[]; currentUserName: string }
  | { status: 'error'; message: string }

export function useEventDetailsViewModel(eventId: string) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [isEnrolled, setIsEnrolled] = useState(false)

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      const [event, currentUser] = await Promise.all([
        eventRepository.getEvent(eventId),
        userRepository.getCurrentUser(),
      ])
      if (!event) {
        setState({ status: 'error', message: 'Event not found' })
        return
      }
      const [attendees, enrolledIds, association] = await Promise.all([
        userRepository.getUsersEnrolledInEvent(eventId),
        currentUser ? userRepository.getEnrolledEventIds(currentUser.id) : Promise.resolve([]),
        associationRepository.getAssociation(event.association_id),
      ])
      setIsEnrolled(enrolledIds.includes(eventId))
      setState({
        status: 'success',
        event,
        association: association ?? null,
        attendees,
        currentUserName: currentUser?.display_name ?? 'Someone',
      })
    } catch {
      setState({ status: 'error', message: 'Failed to load event' })
    }
  }, [eventId])

  useFocusEffect(useCallback(() => { load() }, [load]))

  const handleEnroll = useCallback(async () => {
    const result = await userRepository.subscribeToEvent(eventId)
    if (result.success) { setIsEnrolled(true); load() }
  }, [eventId, load])

  const handleUnenroll = useCallback(async () => {
    const result = await userRepository.unsubscribeFromEvent(eventId)
    if (result.success) { setIsEnrolled(false); load() }
  }, [eventId, load])

  return { state, isEnrolled, handleEnroll, handleUnenroll }
}
