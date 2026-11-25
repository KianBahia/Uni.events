/**
 * R4: calendar grid and events per day (src/ui/hooks/useCalendarGridViewModel.ts).
 * Spec: docs/testing/requirements.md (R4):
 *   - the month grid starts on Monday, its length is a multiple of 7, and it contains every day of
 *     the month (PBT over arbitrary year/month; BVA: February in a leap year, months starting on a
 *     Monday or a Sunday);
 *   - a selected day lists exactly the events starting that day, with enrolled events first.
 * Also: the enrolled-day marker (a dot on days with an enrolled event) and month navigation across
 * the year boundary (user-visible calendar behaviour).
 *
 * Runs the real hook with the local fake repositories. The events below are added for this file
 * only (2031 dates, no seeded event is near them) and removed afterwards. TZ is pinned to UTC in
 * jest.globalSetup.js. Added for mutation testing (docs/testing/mutation-analysis.md).
 */
import fc from 'fast-check';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useCalendarGridViewModel } from '../../src/ui/hooks/useCalendarGridViewModel';
import { eventRepositoryLocal } from '../../src/model/event/eventRepositoryLocal';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { Event } from '../../src/model/event/Event';

const makeEvent = (id: string, start_date: string): Event => ({
  id,
  university_id: 'uni-epfl',
  association_id: 'r4-club',
  title: id,
  description: '',
  image_url: null,
  category: 'OTHER',
  tags: [],
  start_date,
  end_date: null,
  location_name: null,
  location_lat: null,
  location_lng: null,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: '2030-01-01T00:00:00Z',
});

// Selected day: 12 March 2031. Inserted non-enrolled first, so "enrolled first" must come from sorting.
const EVENTS = [
  makeEvent('r4-day-a', '2031-03-12T09:00:00Z'),
  makeEvent('r4-day-b', '2031-03-12T11:00:00Z'),
  makeEvent('r4-day-enrolled', '2031-03-12T18:00:00Z'),
  makeEvent('r4-other-year', '2032-03-12T10:00:00Z'),
  makeEvent('r4-other-month', '2031-04-12T10:00:00Z'),
  makeEvent('r4-other-day', '2031-03-13T10:00:00Z'),
  makeEvent('r4-enrolled-other-day', '2031-03-20T10:00:00Z'),
  makeEvent('r4-invalid-date', 'not-a-date'),
];
const ENROLLED = ['r4-day-enrolled', 'r4-enrolled-other-day'];

beforeAll(async () => {
  userRepositoryLocal.simulateLogin('user101');
  for (const e of EVENTS) await eventRepositoryLocal.createEvent(e);
  for (const id of ENROLLED) await userRepositoryLocal.subscribeToEvent(id);
});

afterAll(async () => {
  userRepositoryLocal.simulateLogin('user101');
  for (const id of ENROLLED) await userRepositoryLocal.unsubscribeFromEvent(id);
  for (const e of EVENTS) await eventRepositoryLocal.deleteEvent(e.id);
});

async function loadedHook() {
  const hook = renderHook(() => useCalendarGridViewModel());
  await waitFor(() => {
    expect(hook.result.current.events.some((e) => e.id === 'r4-day-a')).toBe(true);
    expect(hook.result.current.enrolledEventIds).toEqual(expect.arrayContaining(ENROLLED));
  });
  return hook;
}

const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');

describe('R4 month grid (calculateCalendarDays)', () => {
  it('property: for any month, the grid starts on Monday, is whole weeks, and holds every day of the month once, in order', async () => {
    const { result } = await loadedHook();
    const grid = result.current.calculateCalendarDays;
    fc.assert(
      fc.property(fc.integer({ min: 1990, max: 2100 }), fc.integer({ min: 0, max: 11 }), (year, month) => {
        const days = grid({ year, month });
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        // starts on Monday, whole weeks, at most 6 weeks
        expect(days[0].getDay()).toBe(1);
        expect(days.length % 7).toBe(0);
        expect(days.length).toBeLessThanOrEqual(42);
        // consecutive calendar days, no gaps or repeats
        for (let i = 1; i < days.length; i++) {
          const prev = days[i - 1];
          const expected = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1);
          expect(ymd(days[i])).toBe(ymd(expected));
        }
        // every day of the month exactly once
        const inMonth = days.filter((d) => d.getFullYear() === year && d.getMonth() === month).map((d) => d.getDate());
        expect(inMonth).toEqual(Array.from({ length: daysInMonth }, (_, i) => i + 1));
        // padding is less than a week on each side
        const lead = days.findIndex((d) => d.getMonth() === month && d.getDate() === 1);
        expect(lead).toBeLessThan(7);
        expect(days.length - lead - daysInMonth).toBeLessThan(7);
      }),
      { numRuns: 200 }
    );
  });

  it.each([
    // [label, year, month (0-based), length, first cell, last cell]
    ['February 2027 (non-leap, starts on a Monday, ends on a Sunday)', 2027, 1, 28, '2027-2-1', '2027-2-28'],
    ['February 2028 (leap year, starts on a Tuesday)', 2028, 1, 35, '2028-1-31', '2028-3-5'],
    ['February 2026 (starts on a Sunday: 6 leading days)', 2026, 1, 35, '2026-1-26', '2026-3-1'],
    ['May 2026 (31 days, ends on a Sunday: no trailing days)', 2026, 4, 35, '2026-4-27', '2026-5-31'],
  ])('BVA: %s', async (_label, year, month, length, first, last) => {
    const { result } = await loadedHook();
    const days = result.current.calculateCalendarDays({ year, month });
    expect(days).toHaveLength(length);
    expect(ymd(days[0])).toBe(first);
    expect(ymd(days[days.length - 1])).toBe(last);
  });
});

describe('R4 events for the selected day (getEventsForDate)', () => {
  it('lists exactly the events starting that day, enrolled first', async () => {
    const { result } = await loadedHook();
    const ids = result.current.getEventsForDate(new Date(2031, 2, 12)).map((e) => e.id);
    // Same day number in another year, month or day, and an unparseable date, are all excluded.
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe('r4-day-enrolled');
    expect(ids.slice(1).sort()).toEqual(['r4-day-a', 'r4-day-b']);
  });

  it('a day with no events lists nothing', async () => {
    const { result } = await loadedHook();
    expect(result.current.getEventsForDate(new Date(2031, 2, 14))).toStrictEqual([]);
  });
});

describe('R4 enrolled-day marker (hasEnrolledEventsOnDate)', () => {
  it('is true on a day with an enrolled event, false on days with only other events or none', async () => {
    const { result } = await loadedHook();
    const has = result.current.hasEnrolledEventsOnDate;
    expect(has(new Date(2031, 2, 12))).toBe(true); // enrolled + non-enrolled events
    expect(has(new Date(2031, 2, 20))).toBe(true); // enrolled event only
    expect(has(new Date(2031, 2, 13))).toBe(false); // non-enrolled event only
    expect(has(new Date(2032, 2, 20))).toBe(false); // same day, other year: nothing
    expect(has(new Date(2031, 2, 14))).toBe(false); // no events
  });
});

describe('R4 month navigation across the year boundary', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2030-12-15T12:00:00Z') }));
  afterEach(() => jest.useRealTimers());

  it('next from December goes to January of the next year; previous goes back across it', async () => {
    const { result } = renderHook(() => useCalendarGridViewModel());
    expect(result.current.currentMonth).toEqual({ year: 2030, month: 11 });
    act(() => result.current.nextMonth());
    expect(result.current.currentMonth).toEqual({ year: 2031, month: 0 });
    act(() => result.current.previousMonth());
    expect(result.current.currentMonth).toEqual({ year: 2030, month: 11 });
    act(() => result.current.previousMonth());
    expect(result.current.currentMonth).toEqual({ year: 2030, month: 10 });
  });
});

// Added for R4 completion (new block; the tests above are unchanged): the four boundary months
// named in R4's approach, with the number of leading days from the previous month.
describe('R4 grid BVA (Feb leap / Feb / Monday start / Sunday start)', () => {
  it.each([
    // [label, year, month (0-based), leading days, length, first cell, last cell]
    ['February 2028 (leap year, 29 days)', 2028, 1, 1, 35, '2028-1-31', '2028-3-5'],
    ['February 2027 (28 days, Monday to Sunday)', 2027, 1, 0, 28, '2027-2-1', '2027-2-28'],
    ['June 2026 (starts on a Monday: no leading days)', 2026, 5, 0, 35, '2026-6-1', '2026-7-5'],
    ['March 2026 (starts on a Sunday: 6 leading days)', 2026, 2, 6, 42, '2026-2-23', '2026-4-5'],
  ])('%s', async (_label, year, month, leading, length, first, last) => {
    const { result } = await loadedHook();
    const days = result.current.calculateCalendarDays({ year, month });
    expect(days).toHaveLength(length);
    expect(ymd(days[0])).toBe(first);
    expect(ymd(days[days.length - 1])).toBe(last);
    expect(days.findIndex((d) => d.getMonth() === month && d.getDate() === 1)).toBe(leading);
  });
});
