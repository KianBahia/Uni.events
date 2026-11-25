/**
 * @jest-environment ./test-utils/jestEnvironmentEuropeZurich.js
 */
/*
 * R4 in the app users' time zone (Europe/Zurich): an event belongs to its LOCAL start day, in the
 * day list (getEventsForDate) and for the enrolled dot (hasEnrolledEventsOnDate). Events just after
 * local midnight are on the previous day in UTC, so a UTC-based day check would put them a day early.
 * The environment switches the real process zone for this file only (test-utils/
 * jestEnvironmentEuropeZurich.js); the first test proves the switch took effect.
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import type { Event } from '../../src/model/event/Event';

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

async function loadedHook(events: Event[], enrolled: string[]) {
  mockData.events = events;
  mockData.enrolled = enrolled;
  const hook = renderHook(() => useCalendarGridViewModel());
  await waitFor(() => {
    expect(hook.result.current.events).toHaveLength(events.length);
    expect(hook.result.current.enrolledEventIds).toHaveLength(enrolled.length);
  });
  return hook;
}
const ids = (es: Event[]) => es.map((e) => e.id);

describe('time-zone guard: this file really runs in Europe/Zurich', () => {
  it('winter offset is UTC+1, summer offset is UTC+2, and Intl reports Europe/Zurich', () => {
    expect(new Date('2026-02-10T12:00:00Z').getTimezoneOffset()).toBe(-60);
    expect(new Date('2026-07-10T12:00:00Z').getTimezoneOffset()).toBe(-120);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Zurich');
  });
});

describe('R4 local start day in Europe/Zurich: day list and enrolled dot', () => {
  it.each([
    ['winter: 2026-03-11T23:30Z is 00:30 CET on 12 March', '2026-03-11T23:30:00Z', [2026, 2, 12], [2026, 2, 11]],
    ['summer: 2026-07-14T22:30Z is 00:30 CEST on 15 July', '2026-07-14T22:30:00Z', [2026, 6, 15], [2026, 6, 14]],
  ])('%s: listed and dotted on the local day, not the UTC day', async (_l, iso, [y, m, d], [uy, um, ud]) => {
    const { result, unmount } = await loadedHook([makeEvent('late-night', iso)], ['late-night']);
    const localDay = new Date(y, m, d);
    const utcDay = new Date(uy, um, ud);
    expect(ids(result.current.getEventsForDate(localDay))).toEqual(['late-night']);
    expect(result.current.getEventsForDate(utcDay)).toEqual([]);
    expect(result.current.hasEnrolledEventsOnDate(localDay)).toBe(true);
    expect(result.current.hasEnrolledEventsOnDate(utcDay)).toBe(false);
    unmount();
  });
});
