/**
 * Finding 35 (R14 GREEN): the calendar now answers from a day index built once per data change. This
 * differential property proves the change is behaviour-preserving: for random events (dates across a
 * month and year boundary, near midnight, unparseable and null), random enrolled subsets and random
 * days, the real hook returns exactly what the OLD implementation returned (test-utils/
 * calendarDifferential.ts holds the old code as the oracle), in the same order; and the returned array
 * is a copy. fast-check seed DIFF_SEED, 200 runs. TZ=UTC here; the Europe/Zurich run is in
 * useCalendarGridViewModel.differential.zurich.test.ts. Also small unit tests of the pure helpers.
 */
import { runDifferentialProperty, MockData } from '../../test-utils/calendarDifferential';
import { buildDayIndex, dayKey, parseEventDate } from '../../src/ui/hooks/calendarDayIndex';
import type { Event } from '../../src/model/event/Event';

const mockData: MockData = { events: [], enrolled: [] };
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

const ev = (id: string, start_date: string) => ({ id, start_date }) as Event;

describe('finding 35: the day index answers exactly like the old implementation (differential PBT, UTC)', () => {
  it('getEventsForDate (same order) and hasEnrolledEventsOnDate match the old code for random data', async () => {
    await runDifferentialProperty(mockData, useCalendarGridViewModel);
  }, 30_000);
});

describe('finding 35: the pure helpers', () => {
  it('dayKey: same local day -> same key; another year, month or day -> another key', () => {
    expect(dayKey(new Date(2026, 2, 12, 0, 1))).toBe(dayKey(new Date(2026, 2, 12, 23, 59)));
    const base = dayKey(new Date(2026, 2, 12));
    expect(dayKey(new Date(2027, 2, 12))).not.toBe(base);
    expect(dayKey(new Date(2026, 3, 12))).not.toBe(base);
    expect(dayKey(new Date(2026, 2, 13))).not.toBe(base);
    // the key is unambiguous where a plain concatenation could collide (e.g. 2026-1-11 vs 2026-11-1)
    expect(dayKey(new Date(2026, 1, 11))).not.toBe(dayKey(new Date(2026, 11, 1)));
  });

  it('parseEventDate: null for unparseable dates, a Date otherwise', () => {
    expect(parseEventDate('not-a-date')).toBeNull();
    expect(parseEventDate('')).toBeNull();
    expect(parseEventDate('2026-03-12T10:00:00Z')?.toISOString()).toBe('2026-03-12T10:00:00.000Z');
  });

  it('buildDayIndex: keeps the original order per day, skips unparseable dates, marks enrolled days', () => {
    const events = [ev('a', '2026-03-12T10:00:00Z'), ev('x', 'not-a-date'), ev('b', '2026-03-13T09:00:00Z'), ev('c', '2026-03-12T08:00:00Z')];
    const index = buildDayIndex(events, ['c', 'ghost']);
    expect(index.byDay.get(dayKey(new Date(2026, 2, 12)))?.map((e) => e.id)).toEqual(['a', 'c']);
    expect(index.byDay.get(dayKey(new Date(2026, 2, 13)))?.map((e) => e.id)).toEqual(['b']);
    expect([...index.byDay.values()].flat().map((e) => e.id)).not.toContain('x');
    expect(index.enrolledDays).toEqual(new Set([dayKey(new Date(2026, 2, 12))]));
    expect(index.enrolledSet).toEqual(new Set(['c', 'ghost']));
  });
});
