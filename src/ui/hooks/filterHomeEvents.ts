// The Home screen's search and "For You" filter (R3), as a pure function so it can be tested and
// timed on its own (R14). app/(tabs)/index.tsx calls it inside its useMemo. Extracted unchanged.
import { Event } from '../../model/event/Event'
import { SubscriptionFilter } from '../../model/enums/SubscriptionFilter'

/**
 * "All": the events whose title or category contains the query (case-insensitive).
 * "For You" (Subscribed): of those, the enrolled events first, then non-enrolled events from
 * subscribed clubs.
 */
export function filterHomeEvents(
  events: Event[],
  query: string,
  filter: SubscriptionFilter,
  enrolledEventIds: string[],
  subscribedAssociationIds: string[]
): Event[] {
  const q = query.toLowerCase();
  const matchesQuery = (e: Event) =>
    !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
  if (filter === SubscriptionFilter.All) return events.filter(matchesQuery);
  const all = events.filter(matchesQuery);
  const enrolled = all.filter((e) => enrolledEventIds.includes(e.id));
  const fromSubscribed = all.filter(
    (e) => !enrolledEventIds.includes(e.id) && subscribedAssociationIds.includes(e.association_id)
  );
  return [...enrolled, ...fromSubscribed];
}
