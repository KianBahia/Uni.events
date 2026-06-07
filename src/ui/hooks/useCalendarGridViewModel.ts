// Mirrors CalendarGridViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { Event } from '../../model/event/Event';
import { eventRepositoryLocal } from '../../model/event/eventRepositoryLocal';
import { useUserStore } from '../../model/store/userStore';

export interface CalendarMonth {
  year: number;
  month: number; // 0-based (0 = January)
}

// Parse "yyyy-MM-dd HH:mm" → Date, returns null if unparseable
function parseEventDate(time: string): Date | null {
  try {
    const datePart = time.trim().substring(0, 10);
    const d = new Date(datePart + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

export function useCalendarGridViewModel() {
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState<CalendarMonth>({
    year: today.getFullYear(),
    month: today.getMonth(),
  });
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [events, setEvents] = useState<Event[]>([]);
  const { enrolledEventIds } = useUserStore();

  useEffect(() => {
    eventRepositoryLocal.getAllEvents().then(setEvents);
  }, []);

  const nextMonth = useCallback(() => {
    setCurrentMonth((m) => {
      const next = new Date(m.year, m.month + 1, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }, []);

  const previousMonth = useCallback(() => {
    setCurrentMonth((m) => {
      const prev = new Date(m.year, m.month - 1, 1);
      return { year: prev.getFullYear(), month: prev.getMonth() };
    });
  }, []);

  const selectDate = useCallback((date: Date) => {
    setSelectedDate(date);
  }, []);

  const getEventsForDate = useCallback(
    (date: Date): Event[] =>
      events
        .filter((e) => {
          const d = parseEventDate(e.time);
          return d ? sameDay(d, date) : false;
        })
        // enrolled events first
        .sort((a, b) => {
          const aE = enrolledEventIds.includes(a.id) ? 0 : 1;
          const bE = enrolledEventIds.includes(b.id) ? 0 : 1;
          return aE - bE;
        }),
    [events, enrolledEventIds]
  );

  const hasEnrolledEventsOnDate = useCallback(
    (date: Date): boolean =>
      events.some((e) => {
        const d = parseEventDate(e.time);
        return d && sameDay(d, date) && enrolledEventIds.includes(e.id);
      }),
    [events, enrolledEventIds]
  );

  // Builds calendar grid with Monday-first columns, padding prev/next month days
  const calculateCalendarDays = useCallback((cm: CalendarMonth): Date[] => {
    const firstOfMonth = new Date(cm.year, cm.month, 1);
    // Mon=0 … Sun=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(cm.year, cm.month + 1, 0).getDate();

    const days: Date[] = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      days.push(new Date(cm.year, cm.month, -i));
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(cm.year, cm.month, i));
    }
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push(new Date(cm.year, cm.month + 1, i));
    }
    return days;
  }, []);

  // Groups events by "Month Year" key for the list view
  const getGroupedEvents = useCallback(
    (evtList: Event[]): { monthLabel: string; events: Event[] }[] => {
      const withDate = evtList
        .map((e) => ({ event: e, date: parseEventDate(e.time) }))
        .filter((x): x is { event: Event; date: Date } => x.date !== null)
        .sort((a, b) => a.date.getTime() - b.date.getTime());

      const map = new Map<string, Event[]>();
      for (const { event, date } of withDate) {
        const key = date.toLocaleString('en', { month: 'long', year: 'numeric' });
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(event);
      }
      return Array.from(map.entries()).map(([monthLabel, evts]) => ({ monthLabel, events: evts }));
    },
    []
  );

  return {
    currentMonth,
    selectedDate,
    events,
    enrolledEventIds,
    nextMonth,
    previousMonth,
    selectDate,
    getEventsForDate,
    hasEnrolledEventsOnDate,
    calculateCalendarDays,
    getGroupedEvents,
    parseEventDate,
  };
}
