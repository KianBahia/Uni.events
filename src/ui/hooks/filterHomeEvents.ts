// The Home screen's search and "For You" filter (R3), as a pure function so it can be tested and
// timed on its own (R14). app/(tabs)/index.tsx calls it inside its useMemo.
// Finding 48: events that have already ended are not shown (the Calendar is not affected).
import { Event } from '../../model/event/Event'
import { SubscriptionFilter } from '../../model/enums/SubscriptionFilter'
import { parseEventDate } from './calendarDayIndex'

/**
 * Only events that have not ended at `now`: the end is end_date, or start_date when end_date is
 * null; an event is hidden only when its end is strictly before `now` (a running event, or one
 * ending exactly now, is shown). An event whose end can't be parsed is shown (nothing is hidden
 * on bad data).
 * "All": of those, the events whose title or category contains the query (case-insensitive).
 * "For You" (Subscribed): of those, the enrolled events first, then non-enrolled events from
 * subscribed clubs.
 */
export function filterHomeEvents(
  events: Event[],
  query: string,
  filter: SubscriptionFilter,
  enrolledEventIds: string[],
  subscribedAssociationIds: string[],
  now: Date = new Date()
): Event[] {
  const nowMs = now.getTime();
  const notEnded = (e: Event) => {
    const endIso = e.end_date ?? e.start_date;
    const end = endIso ? parseEventDate(endIso) : null;
    return end === null || end.getTime() >= nowMs;
  };
  const q = query.toLowerCase();
  const matchesQuery = (e: Event) =>
    notEnded(e) && (!q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q));
  if (filter === SubscriptionFilter.All) return events.filter(matchesQuery);
  const all = events.filter(matchesQuery);
  const enrolled = all.filter((e) => enrolledEventIds.includes(e.id));
  const fromSubscribed = all.filter(
    (e) => !enrolledEventIds.includes(e.id) && subscribedAssociationIds.includes(e.association_id)
  );
  return [...enrolled, ...fromSubscribed];
}
