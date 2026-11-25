/**
 * R4: "A selected day lists exactly the events starting that day, with enrolled events first."
 * Property-based (fast-check, numRuns 200, fixed seed FC_SEED): for random event sets in one month
 * (some with unparseable dates), a random enrolled subset and a random day, getEventsForDate(day)
 *   - contains exactly the events whose LOCAL start day is that day (independent oracle below),
 *   - lists every enrolled event before every non-enrolled one,
 *   - duplicates and loses nothing.
 * The real hook runs on a mocked repository (fresh data per run). TZ=UTC here (jest.globalSetup.js);
 * the time-zone case is in useCalendarGridViewModel.zurich.test.ts.
 */
import fc from 'fast-check';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { Event } from '../../src/model/event/Event';

const FC_SEED = 20261125;

const mockData: { events: Event[]; enrolled: string[] } = { events: [], enrolled: [] };
jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: { getAllEvents: jest.fn(async () => mockData.events) },
  userRepository: {
    getCurrentUser: jest.fn(async () => ({ id: 'u1', university_id: 'uni-1' })),
    getEnrolledEventIds: jest.fn(async () => mockData.enrolled),
  },
  associationRepository: {},
}));
// eslint-disable-next-line import/first
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';

const makeEvent = (id: string, start_date: string): Event => ({
  id, start_date, university_id: 'uni-1', association_id: 'club-1', title: id, description: '',
  image_url: null, category: 'OTHER', tags: [], end_date: null, location_name: null,
  location_lat: null, location_lng: null, price_type: 'free', price_amount: null, price_currency: null,
  created_at: '2026-01-01T00:00:00.000Z',
});

// One generated event: a day and time in March 2026 (local), or an unparseable date (~15%).
const eventSpec = fc.record({
  bad: fc.integer({ min: 0, max: 99 }).map((x) => x < 15),
  badValue: fc.constantFrom('not-a-date', '', '2026-03-xx'),
  day: fc.integer({ min: 1, max: 31 }),
  minute: fc.integer({ min: 0, max: 24 * 60 - 1 }),
  enrolled: fc.boolean(),
});

/** Independent oracle: the local calendar day of an ISO string, or null if unparseable. */
function localDay(iso: string): [number, number, number] | null {
  const d = new Date(iso);
  return iso && !isNaN(d.getTime()) ? [d.getFullYear(), d.getMonth(), d.getDate()] : null;
}

describe('R4 events for the selected day: property (PBT)', () => {
  it('exactly the events starting that local day, enrolled first, none duplicated or lost', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(eventSpec, { maxLength: 40 }), fc.integer({ min: 1, max: 31 }), async (specs, day) => {
        mockData.events = specs.map((s, i) =>
          makeEvent(`e${i}`, s.bad ? s.badValue : new Date(2026, 2, s.day, Math.floor(s.minute / 60), s.minute % 60).toISOString()));
        mockData.enrolled = specs.flatMap((s, i) => (s.enrolled ? [`e${i}`] : []));

        const hook = renderHook(() => useCalendarGridViewModel());
        await waitFor(() => {
          expect(hook.result.current.events).toHaveLength(mockData.events.length);
          expect(hook.result.current.enrolledEventIds).toHaveLength(mockData.enrolled.length);
        });
        const ids = hook.result.current.getEventsForDate(new Date(2026, 2, day)).map((e) => e.id);
        hook.unmount();

        const expected = mockData.events
          .filter((e) => { const ld = localDay(e.start_date); return ld !== null && ld[0] === 2026 && ld[1] === 2 && ld[2] === day; })
          .map((e) => e.id);
        // exactly those events: nothing lost, nothing extra, no duplicates
        expect(new Set(ids).size).toBe(ids.length);
        expect([...ids].sort()).toEqual([...expected].sort());
        // every enrolled event before every non-enrolled one
        const isEnrolled = ids.map((id) => mockData.enrolled.includes(id));
        const firstNotEnrolled = isEnrolled.indexOf(false);
        if (firstNotEnrolled !== -1) expect(isEnrolled.slice(firstNotEnrolled)).not.toContain(true);
      }),
      { numRuns: 200, seed: FC_SEED }
    );
  }, 30_000);
});
