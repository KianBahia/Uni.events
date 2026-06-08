import { Alert } from 'react-native'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import { Event } from '../../model/event/Event'
import { associationRepository, eventRepository } from '../../model/db/repositoryFactory'

export function useManageEventsViewModel(associationId: string) {
  const router = useRouter()
  const [allEvents, setAllEvents] = useState<Event[]>([])
  const [futureOnly, setFutureOnly] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    const result = await associationRepository.getEventsForAssociation(associationId)
    if (result.success) {
      setAllEvents(result.data)
    } else {
      setError(result.error.message)
    }
    setIsLoading(false)
  }, [associationId])

  useEffect(() => { load() }, [load])

  const now = new Date()
  const events = futureOnly
    ? allEvents.filter(e => new Date(e.start_date) >= now)
    : allEvents

  async function deleteEvent(eventId: string) {
    Alert.alert('Delete Event', 'Are you sure you want to delete this event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const result = await eventRepository.deleteEvent(eventId)
          if (result.success) {
            setAllEvents(prev => prev.filter(e => e.id !== eventId))
          } else {
            Alert.alert('Error', result.error.message)
          }
        },
      },
    ])
  }

  function onAddEvent() {
    router.push(`/admin/${associationId}/events/add`)
  }

  function onEditEvent(eventId: string) {
    router.push(`/admin/${associationId}/events/${eventId}/edit`)
  }

  return {
    events,
    futureOnly,
    toggleFutureFilter: () => setFutureOnly(prev => !prev),
    isLoading,
    error,
    refresh: load,
    deleteEvent,
    onAddEvent,
    onEditEvent,
  }
}
