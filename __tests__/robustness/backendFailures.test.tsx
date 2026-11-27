/**
 * R13: backend and geocoder failure handled gracefully. Spec (docs/testing/requirements.md R13): if a
 * Supabase query or a Nominatim lookup fails (HTTP error, network rejection or timeout), the affected
 * screen shows an error or empty state and the app keeps running.
 * Fault injection at the remaining call sites:
 *   - eventRepositorySupabase (the REAL repository, over the mocked Supabase client): { error } and a
 *     rejected query, for getAllEvents/getEvent, and the screens using them (Event details, Calendar).
 *     "Keeps running" includes: no unhandled promise rejection. Jest itself fails a test in which a
 *     promise rejection goes unhandled (run 1: an intentionally unhandled rejection failed its test), so
 *     a test passing means nothing was left unhandled. A process listener used in run 1 was redundant
 *     (Jest handles the event first) and was removed.
 *   - Nominatim TIMEOUT: a fetch that never resolves. Nominatim HTTP errors and rejections are already
 *     covered by "R15 errors leave a usable form" in useAddEditEventViewModel.nominatimRate.test.ts.
 */
import React from 'react';
import { act, render, renderHook, waitFor } from '@testing-library/react-native';
import { supabase } from '../../src/model/db/supabaseClient';
import { userRepositoryLocal } from '../../src/model/user/userRepositoryLocal';
import { FakeResponse, installStrictFetch, nominatimResponse } from '../../test-utils/strictFetch';

jest.mock('../../src/model/db/repositoryFactory', () => ({
  ...jest.requireActual('../../src/model/db/repositoryFactory'),
  eventRepository: jest.requireActual('../../src/model/event/eventRepositorySupabase').eventRepositorySupabase,
}));
jest.mock('../../src/model/storage/imageUpload', () => ({ uploadImage: jest.fn() }));

// eslint-disable-next-line import/first
import { eventRepositorySupabase } from '../../src/model/event/eventRepositorySupabase';
// eslint-disable-next-line import/first
import { useAddEditEventViewModel } from '../../src/ui/hooks/useAddEditEventViewModel';

const fromMock = supabase.from as unknown as jest.Mock;
type Outcome = 'error' | 'reject';
/** A Supabase query chain whose terminal call (order() or single()) fails the given way. */
function failingChain(outcome: Outcome) {
  const fail = () => (outcome === 'error'
    ? Promise.resolve({ data: null, error: { message: 'injected: relation unavailable' } })
    : Promise.reject(new TypeError('injected: Network request failed')));
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'insert', 'update', 'delete', 'upsert']) chain[m] = () => chain;
  chain.order = fail;
  chain.single = fail;
  return chain;
}

const flushRealTime = () => act(() => new Promise((r) => setTimeout(r, 30)));

let defaultFrom: unknown;
beforeAll(() => { defaultFrom = fromMock.getMockImplementation(); });
beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  userRepositoryLocal.simulateLogin('user101');
});
afterEach(() => {
  fromMock.mockImplementation(defaultFrom as () => unknown);
  jest.restoreAllMocks();
});

describe('R13 eventRepositorySupabase under injected failures', () => {
  it('getAllEvents with { error } returns [] (and logs), getEvent with { error } returns null', async () => {
    fromMock.mockImplementation(() => failingChain('error'));
    await expect(eventRepositorySupabase.getAllEvents()).resolves.toEqual([]);
    await expect(eventRepositorySupabase.getEvent('1')).resolves.toBeNull();
  });
});

describe('R13 Event details screen (getEvent)', () => {
  const EventDetails = () => require('../../app/event-details/[id]/index').default;
  beforeEach(() => { jest.spyOn(require('expo-router'), 'useLocalSearchParams').mockReturnValue({ id: '1' }); });

  it('a query error shows an error state ("Event not found"), and nothing is left unhandled', async () => {
    fromMock.mockImplementation(() => failingChain('error'));
    const Screen = EventDetails();
    const { findByText } = render(<Screen />);
    await findByText('Event not found');
    await flushRealTime(); // an unhandled rejection here fails the test (Jest)
  });

  it('a network rejection shows an error state ("Failed to load event"), and nothing is left unhandled', async () => {
    fromMock.mockImplementation(() => failingChain('reject'));
    const Screen = EventDetails();
    const { findByText } = render(<Screen />);
    await findByText('Failed to load event');
    await flushRealTime(); // an unhandled rejection here fails the test (Jest)
  });
});

describe('R13 Calendar screen (getAllEvents)', () => {
  const Calendar = () => require('../../app/(tabs)/calendar').default;

  it('a query error leaves an empty but working calendar, and nothing is left unhandled', async () => {
    fromMock.mockImplementation(() => failingChain('error'));
    const Screen = Calendar();
    const { getByText } = render(<Screen />);
    await flushRealTime();
    expect(getByText('Uni.Events')).toBeTruthy();
  });

  it('a network rejection leaves a working calendar (error or empty state) and NO unhandled rejection', async () => {
    fromMock.mockImplementation(() => failingChain('reject'));
    const Screen = Calendar();
    const { getByText } = render(<Screen />);
    await flushRealTime();
    expect(getByText('Uni.Events')).toBeTruthy();
  });
});

describe('R13 Nominatim timeout (fetch never resolves)', () => {
  let net: ReturnType<typeof installStrictFetch>;
  let hang = true;
  beforeEach(() => {
    jest.useFakeTimers();
    hang = true;
    net = installStrictFetch(() => (_url) => (hang ? new Promise<FakeResponse>(() => undefined) : Promise.resolve(nominatimResponse(['Geneva, Switzerland']))));
  });
  afterEach(() => { expect(net.unexpected).toEqual([]); net.restore(); jest.useRealTimers(); });

  const setup = () => {
    const hook = renderHook(() => useAddEditEventViewModel('club-1', null));
    const type = (q: string) => act(() => { hook.result.current.onLocationQueryChange(q); });
    const advance = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
    return { hook, type, advance };
  };

  it('after 15 s with no response, the search is no longer "searching" (a timeout ends it)', async () => {
    const { hook, type, advance } = setup();
    type('Lausanne');
    await advance(600);
    expect(net.mock).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isLocationSearching).toBe(true);
    await advance(15_000);
    // eslint-disable-next-line no-console
    console.log(`OBS ${JSON.stringify({ case: 'nominatim-timeout', searchingAfter15s: hook.result.current.isLocationSearching })}`);
    expect(hook.result.current.isLocationSearching).toBe(false);
  });

  it('after a request that never answers, the user can search again and gets results', async () => {
    const { hook, type, advance } = setup();
    type('Lausanne');
    await advance(600);
    await advance(15_000);
    hang = false;
    type('Geneva');
    await advance(1_000);
    expect(hook.result.current.locationSuggestions.map((l) => l.name)).toEqual(['Geneva, Switzerland']);
    expect(hook.result.current.isLocationSearching).toBe(false);
  });
});
