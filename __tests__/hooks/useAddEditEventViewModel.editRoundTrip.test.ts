/**
 * @jest-environment ./test-utils/jestEnvironmentEuropeZurich.js
 */
/*
 * R6 (edit mode): loading an existing event into the edit form and saving it unchanged must save the
 * same start_date and end_date. Spec: docs/testing/requirements.md (R6).
 *
 * Runs in Europe/Zurich (the app's users' zone), not UTC: jest.globalSetup.js pins TZ=UTC, which
 * hides time-zone bugs. The custom environment above switches the real process zone for this file
 * only and restores UTC afterwards; the first test proves the switch took effect.
 *
 * The form keeps minutes (HH:MM), so instants are generated at minute precision: seconds cannot
 * round-trip by design. fast-check: numRuns 200, fixed seed (FC_SEED below) so a failure reproduces.
 * DST: the 29 Mar 2026 02:00-03:00 gap and the 25 Oct 2026 02:00-03:00 fold are documented, not
 * asserted as requirements (an HH:MM form cannot name a missing time or the second 02:30).
 * No network: a strict fetch guard fails on any call.
 */
import fc from 'fast-check';
import { Alert } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { installStrictFetch } from '../../test-utils/strictFetch';
import type { Event } from '../../src/model/event/Event';

const FC_SEED = 20261125;

let mockStored: Event | null = null;
const mockCreateEvent = jest.fn();
const mockUpdateEvent = jest.fn();
jest.mock('../../src/model/db/repositoryFactory', () => ({
  eventRepository: {
    getNewUid: () => 'new-event-id',
    createEvent: (...a: unknown[]) => mockCreateEvent(...a),
    updateEvent: (...a: unknown[]) => mockUpdateEvent(...a),
    getEvent: jest.fn(async () => mockStored),
  },
  userRepository: {
    getCurrentUser: jest.fn(async () => ({ id: 'admin-1', university_id: 'uni-1' })),
  },
}));
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { useAddEditEventViewModel } from '../../src/ui/hooks/useAddEditEventViewModel';

let net: ReturnType<typeof installStrictFetch>;
beforeEach(() => {
  mockCreateEvent.mockReset().mockResolvedValue({ success: true });
  mockUpdateEvent.mockReset().mockResolvedValue({ success: true });
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  net = installStrictFetch();
});
afterEach(() => {
  expect(net.unexpected).toEqual([]);
  expect(net.mock).not.toHaveBeenCalled();
  net.restore();
  jest.restoreAllMocks();
});

const makeEvent = (start_date: string, end_date: string | null): Event => ({
  id: 'evt-1',
  university_id: 'uni-1',
  association_id: 'club-1',
  title: 'Round trip',
  description: 'Saved unchanged',
  image_url: null,
  category: 'OTHER',
  tags: [],
  start_date,
  end_date,
  location_name: null,
  location_lat: null,
  location_lng: null,
  price_type: 'free',
  price_amount: null,
  price_currency: null,
  created_at: '2025-12-01T00:00:00.000Z',
});

/** Loads `event` into the edit form, saves it unchanged, and returns what updateEvent received. */
async function loadAndSaveUnchanged(event: Event) {
  mockStored = event;
  mockUpdateEvent.mockClear();
  const hook = renderHook(() => useAddEditEventViewModel('club-1', event.id));
  await waitFor(() => expect(hook.result.current.isLoadingEvent).toBe(false));
  await act(async () => { await hook.result.current.submit(); });
  hook.unmount();
  const call = mockUpdateEvent.mock.calls[0];
  return call ? (call[1] as Event) : null;
}

// Local wall-clock time in Europe/Zurich (the environment's zone) -> ISO instant.
const local = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo - 1, d, h, mi).toISOString();

describe('time-zone guard: this file really runs in Europe/Zurich', () => {
  it('winter offset is UTC+1, summer offset is UTC+2, and Intl reports Europe/Zurich', () => {
    expect(new Date('2026-02-10T12:00:00Z').getTimezoneOffset()).toBe(-60);
    expect(new Date('2026-07-10T12:00:00Z').getTimezoneOffset()).toBe(-120);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Zurich');
  });
});

// RED (R6, finding 25): isoDate reads the UTC date but isoTime the local time, so a start in the
// early local hours loads with the previous day's date and is saved a day early.
describe('R6 edit round trip: saving an unchanged event keeps its start and end (examples)', () => {
  it('10 Feb 2026 00:30 local (2026-02-09T23:30Z) is saved unchanged', async () => {
    const start = local(2026, 2, 10, 0, 30);
    const saved = await loadAndSaveUnchanged(makeEvent(start, null));
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: '10 Feb 00:30 local', loaded: start, saved: saved?.start_date })}`);
    expect(saved?.start_date).toBe(start);
  });

  it('10 Feb 2026 23:30 local (2026-02-10T22:30Z) is saved unchanged', async () => {
    const start = local(2026, 2, 10, 23, 30);
    const end = local(2026, 2, 11, 1, 0);
    const saved = await loadAndSaveUnchanged(makeEvent(start, end));
    expect(saved?.start_date).toBe(start);
    expect(saved?.end_date).toBe(end);
  });
});

// RED (R6, finding 25). Run 1 counterexample: [1767222000000 (local 1 Jan 2026 00:00), null].
describe('R6 edit round trip: property over instants in 2026-2027 (PBT)', () => {
  const MIN = 60_000;
  const uniform = fc.integer({ min: Date.UTC(2026, 0, 1) / MIN, max: Date.UTC(2027, 11, 31, 23, 59) / MIN }).map((m) => m * MIN);
  // Every minute of the two DST change days, local midnight to midnight.
  const dstDays = fc.tuple(fc.constantFrom([2026, 3, 29], [2026, 10, 25]), fc.integer({ min: 0, max: 24 * 60 - 1 }))
    .map(([[y, mo, d], m]) => new Date(y, mo - 1, d, 0, 0).getTime() + m * MIN);
  // Local 00:00-01:59 on any day: where the UTC date and the local date differ.
  const earlyLocal = fc.tuple(fc.integer({ min: 0, max: 729 }), fc.integer({ min: 0, max: 119 }))
    .map(([day, m]) => new Date(2026, 0, 1 + day, Math.floor(m / 60), m % 60).getTime());
  const startMs = fc.oneof(uniform, dstDays, earlyLocal);
  const endOffsetMin = fc.option(fc.integer({ min: 0, max: 72 * 60 }), { nil: null });

  it('for any start (and optional end), load + save unchanged keeps both instants', async () => {
    await fc.assert(
      fc.asyncProperty(startMs, endOffsetMin, async (s, endOff) => {
        const start = new Date(s).toISOString();
        const end = endOff === null ? null : new Date(s + endOff * MIN).toISOString();
        const saved = await loadAndSaveUnchanged(makeEvent(start, end));
        expect(saved).not.toBeNull();
        expect({ start_date: saved!.start_date, end_date: saved!.end_date }).toEqual({ start_date: start, end_date: end });
      }),
      { numRuns: 200, seed: FC_SEED }
    );
  });
});

describe('DST, documented (not a requirement): what the form does with a missing local time', () => {
  it('29 Mar 2026 02:30 local does not exist (02:00-03:00 is skipped); record what is saved', async () => {
    const hook = renderHook(() => useAddEditEventViewModel('club-1', null));
    act(() => {
      hook.result.current.update('title', 'Gap');
      hook.result.current.update('description', 'DST gap');
      hook.result.current.update('startDateRaw', '2026-03-29');
      hook.result.current.update('startTimeRaw', '02:30');
    });
    await act(async () => { await hook.result.current.submit(); });
    const savedStart = mockCreateEvent.mock.calls[0]?.[0]?.start_date ?? null;
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'DST gap 2026-03-29 02:30 local', savedStart })}`);
    // Either neighbour of the gap is a reasonable reading; the test only records which one.
    expect(['2026-03-29T00:30:00.000Z', '2026-03-29T01:30:00.000Z']).toContain(savedStart);
  });
});
