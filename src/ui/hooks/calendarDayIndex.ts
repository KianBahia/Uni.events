// Pure helpers for the calendar (useCalendarGridViewModel): an index of events by LOCAL day, built once
// per data change instead of re-scanning and re-parsing every event for every grid cell on every
// render (finding 35: O(cells × N) made the R14 calendar render path miss its 16 ms budget on CI).
// A "day" is the local calendar day (year, month, date), exactly what the old sameDay() compared.
import { Event } from '../../model/event/Event'

/** An event's start date, or null if it can't be parsed (unchanged from the hook). */
export function parseEventDate(isoString: string): Date | null {
  try {
    const d = new Date(isoString)
    return isNaN(d.getTime()) ? null : d
  } catch {
    return null
  }
}

/** The local calendar day of `date` as a key: same key <=> same local year, month and date. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export interface DayIndex {
  /** The enrolled event ids, for O(1) lookups. */
  enrolledSet: Set<string>
  /** Events per local day, in their original order; unparseable dates are skipped. */
  byDay: Map<string, Event[]>
  /** The local days with at least one enrolled event (the calendar's dot). */
  enrolledDays: Set<string>
}

export function buildDayIndex(events: Event[], enrolledEventIds: string[]): DayIndex {
  const enrolledSet = new Set(enrolledEventIds)
  const byDay = new Map<string, Event[]>()
  const enrolledDays = new Set<string>()
  for (const event of events) {
    const date = parseEventDate(event.start_date)
    if (!date) continue
    const key = dayKey(date)
    const bucket = byDay.get(key)
    if (bucket) bucket.push(event)
    else byDay.set(key, [event])
    if (enrolledSet.has(event.id)) enrolledDays.add(key)
  }
  return { enrolledSet, byDay, enrolledDays }
}
