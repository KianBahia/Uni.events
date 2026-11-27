import { useCallback, useMemo, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { Event } from '../../model/event/Event'
import { eventRepository, userRepository } from '../../model/db/repositoryFactory'
import { buildDayIndex, dayKey, parseEventDate } from './calendarDayIndex'

export interface CalendarMonth {
  year: number;
  month: number; // 0-based
}

export function useCalendarGridViewModel() {
  const today = new Date()
  const [currentMonth, setCurrentMonth] = useState<CalendarMonth>({
    year: today.getFullYear(),
    month: today.getMonth(),
  })
  const [selectedDate, setSelectedDate] = useState<Date>(today)
  const [events, setEvents] = useState<Event[]>([])
  const [enrolledEventIds, setEnrolledEventIds] = useState<string[]>([])
  const [loadError, setLoadError] = useState(false)

  // R13 (finding 44): a failed load (e.g. a network rejection) shows an error instead of being an
  // unhandled promise rejection with a silently empty calendar.
  const loadData = useCallback(async () => {
    try {
      const [allEvents, user] = await Promise.all([
        eventRepository.getAllEvents(),
        userRepository.getCurrentUser(),
      ])
      setEvents(allEvents)
      if (user) {
        const enrolled = await userRepository.getEnrolledEventIds(user.id)
        setEnrolledEventIds(enrolled)
      }
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }, [])

  useFocusEffect(useCallback(() => { loadData() }, [loadData]))

  const refresh = useCallback(async () => { await loadData() }, [loadData])

  const nextMonth = useCallback(() => {
    setCurrentMonth((m) => {
      const next = new Date(m.year, m.month + 1, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }, [])

  const previousMonth = useCallback(() => {
    setCurrentMonth((m) => {
      const prev = new Date(m.year, m.month - 1, 1)
      return { year: prev.getFullYear(), month: prev.getMonth() }
    })
  }, [])

  const selectDate = useCallback((date: Date) => { setSelectedDate(date) }, [])

  // Events indexed by local day, rebuilt only when the data changes (finding 35): the calendar asks
  // for every grid cell on every render, which used to re-scan and re-parse all events each time.
  const index = useMemo(() => buildDayIndex(events, enrolledEventIds), [events, enrolledEventIds])

  const getEventsForDate = useCallback(
    (date: Date): Event[] =>
      [...(index.byDay.get(dayKey(date)) ?? [])] // a copy: callers never get the index's own array
        .sort((a, b) => {
          const aE = index.enrolledSet.has(a.id) ? 0 : 1
          const bE = index.enrolledSet.has(b.id) ? 0 : 1
          return aE - bE
        }),
    [index]
  )

  const hasEnrolledEventsOnDate = useCallback(
    (date: Date): boolean => index.enrolledDays.has(dayKey(date)),
    [index]
  )

  const calculateCalendarDays = useCallback((cm: CalendarMonth): Date[] => {
    const firstOfMonth = new Date(cm.year, cm.month, 1)
    const startOffset = (firstOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(cm.year, cm.month + 1, 0).getDate()
    const days: Date[] = []
    for (let i = startOffset - 1; i >= 0; i--) {
      days.push(new Date(cm.year, cm.month, -i))
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(cm.year, cm.month, i))
    }
    const remaining = (7 - (days.length % 7)) % 7
    for (let i = 1; i <= remaining; i++) {
      days.push(new Date(cm.year, cm.month + 1, i))
    }
    return days
  }, [])

  const getGroupedEvents = useCallback(
    (evtList: Event[]): { monthLabel: string; events: Event[] }[] => {
      const withDate = evtList
        .map((e) => ({ event: e, date: parseEventDate(e.start_date) }))
        .filter((x): x is { event: Event; date: Date } => x.date !== null)
        .sort((a, b) => a.date.getTime() - b.date.getTime())
      const map = new Map<string, Event[]>()
      for (const { event, date } of withDate) {
        const key = date.toLocaleString('en', { month: 'long', year: 'numeric' })
        if (!map.has(key)) map.set(key, [])
        map.get(key)!.push(event)
      }
      return Array.from(map.entries()).map(([monthLabel, evts]) => ({ monthLabel, events: evts }))
    },
    []
  )

  return {
    currentMonth, selectedDate, events, enrolledEventIds, loadError,
    nextMonth, previousMonth, selectDate, refresh,
    getEventsForDate, hasEnrolledEventsOnDate,
    calculateCalendarDays, getGroupedEvents, parseEventDate,
  }
}
