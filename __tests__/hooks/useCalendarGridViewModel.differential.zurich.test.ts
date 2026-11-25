/**
 * @jest-environment ./test-utils/jestEnvironmentEuropeZurich.js
 */
/*
 * Finding 35 (R14 GREEN): the same differential property as useCalendarGridViewModel.differential.test.ts
 * (shared from test-utils/calendarDifferential.ts, not copied), run in Europe/Zurich. Dates near
 * midnight are exactly where a local-day key could disagree with the old sameDay(). The first test
 * proves the time zone really switched.
 */
import { runDifferentialProperty, MockData } from '../../test-utils/calendarDifferential';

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

describe('time-zone guard: this file really runs in Europe/Zurich', () => {
  it('winter offset is UTC+1, summer offset is UTC+2, and Intl reports Europe/Zurich', () => {
    expect(new Date('2026-02-10T12:00:00Z').getTimezoneOffset()).toBe(-60);
    expect(new Date('2026-07-10T12:00:00Z').getTimezoneOffset()).toBe(-120);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Zurich');
  });
});

describe('finding 35: the day index answers exactly like the old implementation (differential PBT, Europe/Zurich)', () => {
  it('getEventsForDate (same order) and hasEnrolledEventsOnDate match the old code for random data', async () => {
    await runDifferentialProperty(mockData, useCalendarGridViewModel);
  }, 30_000);
});
