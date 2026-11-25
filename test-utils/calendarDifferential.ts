// Differential property for the calendar day index (finding 35). The ORACLE is a verbatim copy of the
// OLD useCalendarGridViewModel logic (before the index): parseEventDate + sameDay + filter/sort, and
// some(...) for the enrolled dot. The real hook must return exactly the same results, in the same
// order, for random data. Shared by a UTC file and a Europe/Zurich file (dates near local midnight).
import fc from 'fast-check';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { Event } from '../src/model/event/Event';

export const DIFF_SEED = 20261125;

// ── the OLD implementation (oracle), copied verbatim from useCalendarGridViewModel.ts @ 191cbb0 ──
function oldParseEventDate(isoString: string): Date | null {
  try {
    const d = new Date(isoString);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}
function oldSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}
export function oldGetEventsForDate(events: Event[], enrolledEventIds: string[], date: Date): Event[] {
  return events
    .filter((e) => {
      const d = oldParseEventDate(e.start_date);
      return d ? oldSameDay(d, date) : false;
    })
    .sort((a, b) => {
      const aE = enrolledEventIds.includes(a.id) ? 0 : 1;
      const bE = enrolledEventIds.includes(b.id) ? 0 : 1;
      return aE - bE;
    });
}
export function oldHasEnrolledEventsOnDate(events: Event[], enrolledEventIds: string[], date: Date): boolean {
  return events.some((e) => {
    const d = oldParseEventDate(e.start_date);
    return !!(d && oldSameDay(d, date) && enrolledEventIds.includes(e.id));
  });
}

// ── generator ──
const makeEvent = (id: string, start_date: string): Event => ({
  id, start_date, university_id: 'uni-1', association_id: 'club-1', title: id, description: '',
  image_url: null, category: 'OTHER', tags: [], end_date: null, location_name: null,
  location_lat: null, location_lng: null, price_type: 'free', price_amount: null, price_currency: null,
  created_at: '2026-01-01T00:00:00.000Z',
});

// Local days around a month AND year boundary: 29 Dec 2026 .. 3 Jan 2027.
const LOCAL_DAYS: Array<[number, number, number]> = [[2026, 11, 29], [2026, 11, 30], [2026, 11, 31], [2027, 0, 1], [2027, 0, 2], [2027, 0, 3]];
// Instants right around UTC midnight: in Europe/Zurich these fall on a different local day than in UTC.
const NEAR_UTC_MIDNIGHT = ['2026-12-30T23:30:00Z', '2026-12-31T23:59:00Z', '2027-01-01T00:00:00Z', '2027-01-01T22:45:00Z', '2027-01-02T23:15:00Z'];

const startDate = fc.oneof(
  { weight: 6, arbitrary: fc.tuple(fc.constantFrom(...LOCAL_DAYS), fc.integer({ min: 0, max: 24 * 60 - 1 }))
    .map(([[y, m, d], min]) => new Date(y, m, d, Math.floor(min / 60), min % 60).toISOString()) },
  // near local midnight (00:00-00:59 and 23:00-23:59 local)
  { weight: 2, arbitrary: fc.tuple(fc.constantFrom(...LOCAL_DAYS), fc.constantFrom(0, 23), fc.integer({ min: 0, max: 59 }))
    .map(([[y, m, d], h, min]) => new Date(y, m, d, h, min).toISOString()) },
  { weight: 2, arbitrary: fc.constantFrom(...NEAR_UTC_MIDNIGHT) },
  // ~15% unusable: unparseable strings, and null (which the old code parses as 1970-01-01)
  { weight: 2, arbitrary: fc.constantFrom('not-a-date', '', '2026-12-xx', null as unknown as string) },
);

export const differentialInput = fc.record({
  dates: fc.array(fc.record({ date: startDate, enrolled: fc.boolean(), reuseId: fc.integer({ min: 0, max: 9 }) }), { maxLength: 40 }),
  ghostEnrolled: fc.boolean(), // an enrolled id that matches no event
  queries: fc.array(
    fc.oneof(
      fc.constantFrom(...LOCAL_DAYS).map(([y, m, d]) => new Date(y, m, d)),
      fc.constantFrom(new Date(2027, 1, 1), new Date(1970, 0, 1)), // no events / the epoch (null dates)
    ),
    { minLength: 1, maxLength: 6 }
  ),
});

export function buildInput(input: { dates: Array<{ date: string; enrolled: boolean; reuseId: number }>; ghostEnrolled: boolean }) {
  // ids: mostly unique, sometimes repeated (reuseId === 0 reuses the previous id) to probe duplicates
  const events = input.dates.map((s, i) => makeEvent(s.reuseId === 0 && i > 0 ? `e${i - 1}` : `e${i}`, s.date));
  const enrolled = input.dates.flatMap((s, i) => (s.enrolled ? [events[i].id] : []));
  if (input.ghostEnrolled) enrolled.push('ghost-event');
  return { events, enrolled };
}

export interface MockData { events: Event[]; enrolled: string[] }
type CalendarVM = {
  events: Event[];
  enrolledEventIds: string[];
  getEventsForDate: (d: Date) => Event[];
  hasEnrolledEventsOnDate: (d: Date) => boolean;
};

/** Runs the differential property: the real hook (fed through mockData) vs the old implementation. */
export async function runDifferentialProperty(mockData: MockData, useHook: () => CalendarVM, numRuns = 200) {
  await fc.assert(
    fc.asyncProperty(differentialInput, async (input) => {
      const { events, enrolled } = buildInput(input);
      mockData.events = events;
      mockData.enrolled = enrolled;
      const hook = renderHook(() => useHook());
      await waitFor(() => {
        expect(hook.result.current.events).toHaveLength(events.length);
        expect(hook.result.current.enrolledEventIds).toHaveLength(enrolled.length);
      });
      const vm = hook.result.current;
      for (const day of input.queries) {
        const expected = oldGetEventsForDate(events, enrolled, day);
        const actual = vm.getEventsForDate(day);
        expect(actual).toEqual(expected); // same events, same order
        expect(vm.hasEnrolledEventsOnDate(day)).toBe(oldHasEnrolledEventsOnDate(events, enrolled, day));
        // the returned array is a copy: changing it must not change the next answer
        actual.reverse();
        actual.push(makeEvent('intruder', '2027-01-01T12:00:00Z'));
        expect(vm.getEventsForDate(day)).toEqual(expected);
      }
      hook.unmount();
    }),
    { numRuns, seed: DIFF_SEED }
  );
}
