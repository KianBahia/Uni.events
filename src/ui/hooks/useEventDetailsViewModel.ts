import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { Association } from '../../model/association/Association'
import { Event } from '../../model/event/Event'
import { User } from '../../model/user/User'
import { associationRepository, eventRepository, userRepository } from '../../model/db/repositoryFactory'

type State =
  | { status: 'loading' }
  | {
      status: 'success'
      event: Event
      association: Association | null
      attendees: User[]
      friendAttendeeNames: string[]
      currentUserName: string
    }
  | { status: 'error'; message: string }

export function useEventDetailsViewModel(eventId: string) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [isEnrolled, setIsEnrolled] = useState(false)

  const load = useCallback(async () => {
    // Only show the full-screen spinner on first load — refocus refetches stay silent.
    setState((prev) => (prev.status === 'success' ? prev : { status: 'loading' }))
    try {
      const [event, currentUser] = await Promise.all([
        eventRepository.getEvent(eventId),
        userRepository.getCurrentUser(),
      ])
      if (!event) {
        setState({ status: 'error', message: 'Event not found' })
        return
      }
      const [attendees, enrolledIds, association, friends] = await Promise.all([
        userRepository.getUsersEnrolledInEvent(eventId),
        currentUser ? userRepository.getEnrolledEventIds(currentUser.id) : Promise.resolve([]),
        associationRepository.getAssociation(event.association_id),
        currentUser ? userRepository.getFriends(currentUser.id) : Promise.resolve([]),
      ])
      setIsEnrolled(enrolledIds.includes(eventId))
      const friendIds = new Set(friends.map((f) => f.id))
      const friendAttendeeNames = attendees
        .filter((a) => friendIds.has(a.id) && a.id !== currentUser?.id)
        .map((a) => a.display_name)
        .sort((a, b) => a.localeCompare(b))
      setState({
        status: 'success',
        event,
        association: association ?? null,
        attendees,
        friendAttendeeNames,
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
