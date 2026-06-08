import { useCallback, useEffect, useState } from 'react'
import { Event } from '../../model/event/Event'
import { User } from '../../model/user/User'
import { eventRepository, userRepository } from '../../model/db/repositoryFactory'

type State =
  | { status: 'loading' }
  | { status: 'success'; event: Event; attendees: User[]; currentUserName: string }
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
      const [attendees, enrolledIds] = await Promise.all([
        userRepository.getUsersEnrolledInEvent(eventId),
        currentUser ? userRepository.getEnrolledEventIds(currentUser.id) : Promise.resolve([]),
      ])
      setIsEnrolled(enrolledIds.includes(eventId))
      setState({
        status: 'success',
        event,
        attendees,
        currentUserName: currentUser?.display_name ?? 'Someone',
      })
    } catch {
      setState({ status: 'error', message: 'Failed to load event' })
    }
  }, [eventId])

  useEffect(() => { load() }, [load])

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
